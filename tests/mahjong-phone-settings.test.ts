// E-191: the solo game's choices on the phone and in the board's gear. The music from the gear (the board intent
// `rule`, quiet like the phone's `music`), Random moved on by the rules so every screen names the style that plays,
// the background in use in the phone's view, and Highlight free tiles kept on the table with the looks.
import { describe, expect, it, beforeAll } from "vitest";
// @ts-ignore: a plain browser module of the game, with no types
import * as gen from "../games/mahjong/assets/music-gen.js";
// @ts-ignore: a plain browser module of the game, with no types
import { watchLooks } from "../games/mahjong/assets/looks.js";
import { pickStyle, RANDOM_EVERY, MUSIC_TIMER } from "../games/mahjong/engine/music.ts";
import type { SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, replaysExactly, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});
type M = { style: string; volume: number; period: number; playing: string } | null;
const music = (rt: { state: unknown }) => (game.def.boardView!(rt.state as never) as { music: M }).music;
const phone = (rt: { state: unknown }) => game.def.view(rt.state as never, 0) as unknown as { music: M; background: string | null };

describe("the music from the board's gear (E-191)", () => {
  it("the board sends `rule` with the music: quiet, not a move; a wrong one changes nothing; refused in the four-player game", () => {
    expect(game.manifest.boardIntents).toContain("rule");
    expect(game.manifest.quietIntents).toContain("rule");
    expect(game.manifest.boardIntents!.length).toBeLessThanOrEqual(10);
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    const v = (rt.state as SoloState).v;
    expect(rt.submit(0, { name: "rule", payload: { music: { style: "bells", volume: 2 } } }, "board").ok).toBe(true);
    expect(music(rt)).toEqual({ style: "bells", volume: 2, period: 0, playing: "bells" });
    expect(phone(rt).music).toEqual(music(rt));
    expect((rt.state as SoloState).v).toBe(v);
    for (const payload of [{ music: { style: "blend", volume: 2 } }, { music: { style: "water", volume: 9 } }, { claimSeconds: 5 }, {}, null]) {
      const before = structuredClone(rt.state);
      expect(rt.submit(0, { name: "rule", payload } as never, "board").ok, JSON.stringify(payload)).toBe(false);
      expect(rt.state).toEqual(before);
    }
    const four = start(game, 4, { seed: 5 }).rt;
    const before = structuredClone(four.state);
    expect(four.submit(0, { name: "rule", payload: { music: { style: "forest", volume: 2 } } }, "board").ok).toBe(false);
    expect(four.state).toEqual(before);
  });

  it("Random: the views name the style that plays; the rules move it on every 8 minutes while it is heard", () => {
    const { rt, clock } = start(game, 1, { layout: "pagoda", seed: 4321 });
    expect(rt.submit(0, { name: "rule", payload: { music: { style: "random", volume: 3 } } }, "board").ok).toBe(true);
    const deal = (rt.state as SoloState).deal;
    expect(music(rt)).toMatchObject({ style: "random", period: 0, playing: gen.pickStyle("random", deal, 0) });
    expect(phone(rt).music!.playing).toBe(music(rt)!.playing);
    const t0 = clock.now();
    expect(clock.advance()).toBe(true);
    expect(clock.now() - t0).toBe(RANDOM_EVERY * 1000);
    expect(music(rt)).toMatchObject({ period: 1, playing: gen.pickStyle("random", deal, 1) });
    expect(music(rt)!.playing).not.toBe(gen.pickStyle("random", deal, 0));
    // A change of volume keeps Random's period; a fixed style or Off stops the timer.
    expect(rt.submit(0, { name: "music", payload: { style: "random", volume: 5 } }, "human").ok).toBe(true);
    expect(music(rt)!.period).toBe(1);
    expect(rt.submit(0, { name: "music", payload: { style: "water", volume: 5 } }, "human").ok).toBe(true);
    expect(music(rt)).toMatchObject({ style: "water", playing: "water" });
    // No timer left for Random.
    expect(clock.advance()).toBe(false);
    expect(rt.submit(0, { name: "giveUp" }, "human").ok).toBe(true);
    expect(replaysExactly(game, rt)).toBe(true);
    expect(MUSIC_TIMER).toBe("music");
  });

  it("the rules' Random and the board's are the same", () => {
    expect(RANDOM_EVERY).toBe(gen.RANDOM_EVERY);
    for (const choice of gen.MUSIC_CHOICES) for (let deal = 1; deal < 40; deal++) for (let p = 0; p < 5; p++) expect(pickStyle(choice, deal, p)).toBe(gen.pickStyle(choice, deal, p));
  });
});

describe("the background in use on the phone (E-191)", () => {
  it("the solo phone's view carries the background the game drew", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 });
    const bg = (rt.state as SoloState).background;
    expect(bg).toBeTruthy();
    expect(phone(rt).background).toBe(bg);
  });
});

describe("Highlight free tiles, kept with the looks (E-191)", () => {
  function fakeStore(init: Record<string, unknown> = {}) {
    const data = new Map(Object.entries(init));
    const subs: ((k: string | null, v: unknown) => void)[] = [];
    return {
      get: async (k: string) => data.get(k),
      set: async (k: string, v: unknown) => (data.set(k, v), subs.forEach((f) => f(k, v)), { ok: true }),
      onChange: (f: (k: string | null, v: unknown) => void) => (subs.push(f), () => {}),
    };
  }
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it("on at first; one screen turns it off and every screen hears it; an old table's display choice still counts", async () => {
    const store = fakeStore();
    const seen: boolean[] = [], other: boolean[] = [];
    const a = watchLooks({ store }, (x: { highlightFree: boolean }) => seen.push(x.highlightFree));
    const b = watchLooks({ store }, (x: { highlightFree: boolean }) => other.push(x.highlightFree));
    await tick();
    expect(a.current().highlightFree).toBe(true);
    await a.choose("highlightFree", false);
    await tick();
    expect(seen.at(-1)).toBe(false);
    expect(other.at(-1)).toBe(false);
    expect(b.current().highlightFree).toBe(false);
    const old = watchLooks({}, () => {});
    old.info({ prefs: { showFree: false } });
    expect(old.current().highlightFree).toBe(false);
    for (const w of [a, b, old]) w.destroy();
  });

  it("the phone shows Random's drawn background, not Random", async () => {
    const w = watchLooks({ store: fakeStore({ background: "random" }) }, () => {});
    await tick();
    w.drawn("ink");
    expect(w.current().background).toBe("random");
    expect(w.shown()).toBe("ink");
    w.destroy();
  });
});
