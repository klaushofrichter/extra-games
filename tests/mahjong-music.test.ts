// The solo game's background music (E-189): the phone sets a style and a volume with a quiet intent; the rules check
// and keep it; 0 is no background sound and the default; the table keeps the last choice in the game's data and its
// board sends it at the start of the next game; Random picks a style from the deal number and another now and then;
// the generator is seeded (the same seed, the same piece) and never needs a recording.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-ignore: a plain browser module of the game, with no types
import * as gen from "../games/mahjong/assets/music-gen.js";
import { DEFAULT_MUSIC, MUSIC_MAX_VOLUME, MUSIC_STYLES } from "../games/mahjong/engine/music.ts";
import type { SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, replay, ROOT, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});
const dir = join(ROOT, "games", "mahjong");
const boardMusic = (rt: { state: unknown }) => (game.def.boardView!(rt.state) as { music: unknown }).music;

describe("the music's choice in the rules", () => {
  it("the phone's choices and the rules' are the same; the default is Random at volume 0", () => {
    expect([...MUSIC_STYLES]).toEqual(gen.MUSIC_CHOICES);
    expect(gen.DEFAULT_MUSIC).toEqual(DEFAULT_MUSIC);
    expect(DEFAULT_MUSIC.volume).toBe(0);
    expect(gen.MAX_VOLUME).toBe(MUSIC_MAX_VOLUME);
    expect(gen.MUSIC_CHOICES).not.toContain("blend");
    expect(game.manifest.quietIntents).toContain("music");
    expect(game.manifest.boardIntents!.length).toBeLessThanOrEqual(10);
  });

  it("a new game has none; the phone sets it without a move; a new deal keeps it; a wrong payload changes nothing", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 }, 3);
    expect(boardMusic(rt)).toBeNull();
    expect((game.def.view(rt.state, 0) as { music: unknown }).music).toBeNull();
    const v = (rt.state as SoloState).v;
    expect(rt.submit(0, { name: "music", payload: { style: "water", volume: 3 } }, "human").ok).toBe(true);
    expect(boardMusic(rt)).toMatchObject({ style: "water", volume: 3 });
    expect((rt.state as SoloState).v).toBe(v);
    expect(rt.submit(0, { name: "deal", payload: { n: 77, layout: "pagoda" } }, "human").ok).toBe(true);
    expect(boardMusic(rt)).toMatchObject({ style: "water", volume: 3 });
    for (const payload of [{ style: "blend", volume: 2 }, { style: "water", volume: 6 }, { style: "water", volume: 2.5 }, { style: "water", volume: "3" }, { style: "water" }, null, "forest"]) {
      const before = structuredClone(rt.state);
      expect(rt.submit(0, { name: "music", payload } as never, "human").ok, JSON.stringify(payload)).toBe(false);
      expect(rt.state).toEqual(before);
    }
    expect(rt.submit(0, { name: "music", payload: { style: "random", volume: 0 } }, "human").ok).toBe(true);
    expect(boardMusic(rt)).toMatchObject({ style: "random", volume: 0 });
  });

  it("is refused in the four-player game", () => {
    const { rt } = start(game, 4, { seed: 5 }, 3);
    const before = structuredClone(rt.state);
    expect(rt.submit(0, { name: "music", payload: { style: "forest", volume: 2 } }, "human").ok).toBe(false);
    expect(rt.state).toEqual(before);
  });

  it("a game with music replays exactly", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 99 }, 3);
    rt.submit(0, { name: "music", payload: { style: "bells", volume: 4 } }, "human");
    rt.submit(0, { name: "giveUp" }, "human");
    const end = rt.log.at(-1) as { stateHash?: string };
    expect(replay(game.manifest, game.def, rt.log)).toBe(end.stateHash);
  });
});

describe("kept for the board (the table's game data)", () => {
  it("the next game on the same table starts with the last choice: the phone sends it", () => {
    const store = new Map<string, unknown>();
    // game 1: the phone sets Zither at 4 and keeps it on the table
    const one = start(game, 1, { layout: "pagoda", seed: 11 }, 3).rt;
    const choice = { style: "guzheng", volume: 4 };
    expect(one.submit(0, { name: "music", payload: choice }, "human").ok).toBe(true);
    store.set("music", choice);
    // game 2 on the same table: none in the state; the phone sends what the table kept
    const two = start(game, 1, { layout: "turtle", seed: 12 }, 4).rt;
    expect(boardMusic(two)).toBeNull();
    const p = gen.restorePayload(boardMusic(two), store.get("music"));
    expect(p).toEqual(choice);
    expect(two.submit(0, { name: "music", payload: p }, "human").ok).toBe(true);
    expect(boardMusic(two)).toMatchObject(choice);
    // once set, nothing more is sent
    expect(gen.restorePayload(boardMusic(two), store.get("music"))).toBeNull();
  });

  it("nothing is sent for an empty, broken or default entry", () => {
    expect(gen.restorePayload(null, undefined)).toBeNull();
    expect(gen.restorePayload(null, { style: "blend", volume: 2 })).toBeNull();
    expect(gen.restorePayload(null, { style: "forest", volume: 9 })).toBeNull();
    expect(gen.restorePayload(null, { style: "random", volume: 0 })).toBeNull();
    expect(gen.restorePayload(null, { style: "forest", volume: 0 })).toEqual({ style: "forest", volume: 0 });
  });

  it("the phone keeps the choice under `music` and sends the kept one at the start of a game", () => {
    const deck = readFileSync(join(dir, "deck.js"), "utf8");
    expect(deck).toMatch(/ctx\.store\?\.set\("music", m\)/);
    expect(deck).toMatch(/ctx\.send\("music", m\)/);
    expect(deck).toMatch(/ctx\.store\?\.get\("music"\)/);
    expect(deck).toMatch(/restorePayload\(view\.music, musicKept\)/);
  });
});

describe("the music on the board", () => {
  it("Random: one of the four from the deal number, another each period, every style in use", () => {
    expect(gen.pickStyle("random", 4321)).toBe(gen.pickStyle("random", 4321));
    const seen = new Set<string>();
    for (let deal = 1; deal <= 200; deal++) {
      let prev = gen.pickStyle("random", deal, 0);
      seen.add(prev);
      for (let p = 1; p < 6; p++) {
        const s = gen.pickStyle("random", deal, p);
        expect(s, `deal ${deal} period ${p}`).not.toBe(prev);
        prev = s;
      }
    }
    expect([...seen].sort()).toEqual(["bells", "forest", "guzheng", "water"]);
    for (const s of ["forest", "water", "guzheng", "bells"]) expect(gen.pickStyle(s, 5, 3)).toBe(s);
    expect(gen.RANDOM_EVERY).toBeGreaterThanOrEqual(300);
  });

  it("0 is silent, every step louder than the one before, the full volume at the style's trim", () => {
    expect(gen.volumeGain(0)).toBe(0);
    for (let v = 1; v <= 5; v++) expect(gen.volumeGain(v)).toBeGreaterThan(gen.volumeGain(v - 1));
    expect(gen.volumeGain(5)).toBe(1);
    for (const s of ["forest", "water", "guzheng", "bells"]) expect(gen.TRIM[s]).toBeLessThan(1);
  });

  it("seeded: the same seed gives the same events, another seed others; the zither keeps to its five notes", () => {
    const take = (g: Generator<{ t: number }>, n: number) => Array.from({ length: n }, () => g.next().value);
    expect(take(gen.guzhengEvents(gen.rng(7)), 40)).toEqual(take(gen.guzhengEvents(gen.rng(7)), 40));
    expect(take(gen.guzhengEvents(gen.rng(7)), 40)).not.toEqual(take(gen.guzhengEvents(gen.rng(8)), 40));
    const notes = take(gen.guzhengEvents(gen.rng(3)), 200) as unknown as { t: number; freq: number }[];
    expect(notes.at(-1)!.t).toBeGreaterThan(120);
    const w = gen.wander(gen.rng(1), 60, 0, 1, 0.4);
    const bells = take(gen.bellsEvents(gen.rng(2), w), 60) as unknown as { kind: string }[];
    expect(bells.some((b) => b.kind === "bowl")).toBe(true);
    const birds = take(gen.birdEvents(gen.rng(4), gen.wander(gen.rng(5), 60, 0.2, 1)), 30) as unknown as { t: number; species: string }[];
    expect(birds.every((b, i) => i === 0 || b.t > birds[i - 1]!.t)).toBe(true);
    expect(gen.seedOf("forest", 1)).not.toBe(gen.seedOf("forest", 2));
    expect(gen.seedOf("forest", 1)).not.toBe(gen.seedOf("water", 1));
  });

  it("the instruments: a pluck in tune and dying away, a bell ringing, a bird call; no recordings", () => {
    const sr = 44100;
    const x = gen.ksPluck(gen.rng(1), sr, 440, 2, 0.5) as Float32Array;
    // the pitch from zero crossings in the middle
    let z = 0;
    for (let i = sr * 0.5; i < sr * 1.0; i++) if (x[i - 1]! < 0 && x[i]! >= 0) z++;
    expect(Math.abs(z * 2 - 440)).toBeLessThan(12);
    const rms = (a: Float32Array, from: number, to: number) => Math.sqrt(a.subarray(from, to).reduce((s, v) => s + v * v, 0) / (to - from));
    expect(rms(x, 0, 4410)).toBeGreaterThan(rms(x, sr * 1.5, sr * 1.55) * 3);
    const b = gen.bell(gen.rng(2), sr, 880, 4) as Float32Array;
    expect(rms(b, 0, 4410)).toBeGreaterThan(0.1);
    expect(Math.max(...b.subarray(b.length - 10).map(Math.abs))).toBeLessThan(0.01);
    const c = gen.birdCall(gen.rng(3), sr, "warbler", 0.5) as Float32Array;
    expect(c.length).toBeGreaterThan(sr * 0.3);
    const src = readFileSync(join(dir, "assets", "music-gen.js"), "utf8");
    expect(src).not.toMatch(/^import /m);
    expect(src).not.toMatch(/\.mp3|\.wav|fetch\(/);
  });
});
