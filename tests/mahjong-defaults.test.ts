// Mahjong's defaults and the claim on the phone (E-182, E-183): Hard is the default level; the background's default is
// Random, drawn by the rules from the game's random numbers; the time to claim lists 3 first with 5 the default; the
// settings run Solo, then the four-player game, then the deal number; Claim on the phone.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-ignore: a plain browser module of the game, with no types
import { BACKGROUND_CHOICES, BACKGROUNDS, DEFAULT_BACKGROUND, RANDOM, RANDOM_BACKGROUNDS, shownBackground } from "../games/mahjong/assets/looks.js";
import { RANDOM_BACKGROUNDS as ENGINE_RANDOM } from "../games/mahjong/engine/tiles.ts";
import { decide } from "../games/mahjong/ai/agent.ts";
import { hard } from "../games/mahjong/ai/hard.ts";
import type { HkState } from "../games/mahjong/engine/hk.ts";
import type { SoloState } from "../games/mahjong/engine/solo.ts";
import { loadGame, ROOT, start, type Game } from "./harness.ts";

let game: Game;
beforeAll(async () => {
  game = await loadGame("mahjong");
});
const setting = (key: string) => game.manifest.settings!.find((s) => s.key === key)! as { values?: string[]; default?: unknown };

describe("the defaults (E-182)", () => {
  it("Hard is the default level, in the manifest and for an AI player without one", () => {
    const level = game.manifest.ai!.options!.find((o) => o.key === "level")!;
    expect(level.default).toBe("hard");
    const { rt } = start(game, 4, { seed: 11 });
    const s = rt.state as HkState;
    const seat = s.turn;
    const view = game.def.view(s, seat) as never;
    expect(decide(view, seat, () => 0.5, {})).toEqual(hard(view));
  });

  it("the time to claim lists 3, 5, 8, 12, 20 seconds, with 5 the default", () => {
    expect(setting("claimSeconds").values).toEqual(["3", "5", "8", "12", "20"]);
    expect(setting("claimSeconds").default).toBe("5");
  });

  it("the settings: Solo's layout first, then the four-player game's, then the deal number for both", () => {
    expect(game.manifest.settings!.map((s) => s.key)).toEqual(["layout", "rules", "length", "minFaan", "limit", "payment", "claimSeconds", "turnSeconds", "autoDraw", "showWaits", "tapToDiscard", "seed"]);
  });
});

describe("the background: Random (E-182)", () => {
  it("is the first choice and the default; it draws from the five pictures, the same list as the rules'", () => {
    expect(DEFAULT_BACKGROUND).toBe(RANDOM);
    expect(BACKGROUND_CHOICES[0].id).toBe(RANDOM);
    expect(BACKGROUND_CHOICES.slice(1)).toEqual(BACKGROUNDS);
    expect(RANDOM_BACKGROUNDS).toEqual([...ENGINE_RANDOM]);
    expect(RANDOM_BACKGROUNDS).toHaveLength(5);
  });

  it("shows the game's drawn one for Random, else the choice; Jade felt until the game says", () => {
    expect(shownBackground(RANDOM, "ink")).toBe("ink");
    expect(shownBackground(RANDOM, null)).toBe("jade");
    expect(shownBackground(RANDOM, "nonsense")).toBe("jade");
    expect(shownBackground("plain", "ink")).toBe("plain");
  });

  it("the rules draw one at the start, from the game's random numbers: the same game the same one, and every one comes up", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const a = start(game, 4, { seed: 7 }, seed).rt;
      const b = start(game, 4, { seed: 7 }, seed).rt;
      const bg = (a.state as HkState).background!;
      expect(RANDOM_BACKGROUNDS).toContain(bg);
      expect((b.state as HkState).background).toBe(bg);
      expect((game.def.boardView!(a.state) as { background: string }).background).toBe(bg);
      seen.add(bg);
    }
    expect([...seen].sort()).toEqual([...RANDOM_BACKGROUNDS].sort());
  });

  it("solo draws one too, and a new deal keeps it", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 }, 3);
    const bg = (rt.state as SoloState).background!;
    expect(RANDOM_BACKGROUNDS).toContain(bg);
    const r = rt.submit(0, { name: "deal", payload: { n: 77, layout: "pagoda" } }, "human");
    expect(r.ok).toBe(true);
    expect((rt.state as SoloState).deal).toBe(77);
    expect((rt.state as SoloState).background).toBe(bg);
  });
});

describe("Claim on the phone (E-183)", () => {
  const deck = readFileSync(join(ROOT, "games", "mahjong", "deck.js"), "utf8");
  it("the claim panel has Claim with the tile and Decline; Claim sends the one claim there is or opens the choices", () => {
    expect(deck).toMatch(/data-claim-go="1"[^`]*\$\{tileSvg\(c\.tile/);
    expect(deck).toMatch(/data-pass="1">Decline</);
    expect(deck).toMatch(/choices\.length === 1\) return void ctx\.send\("claim"/);
  });
});

describe("the solo status on the board (E-185)", () => {
  it("is off at first; the phone's tap turns it on and off; a new deal keeps it; a wrong payload changes nothing", () => {
    const { rt } = start(game, 1, { layout: "pagoda", seed: 4321 }, 3);
    const shown = () => (game.def.boardView!(rt.state) as { showStatus: boolean }).showStatus;
    expect(shown()).toBe(false);
    expect((game.def.view(rt.state, 0) as { showStatus: boolean }).showStatus).toBe(false);
    const v = (rt.state as SoloState).v;
    expect(rt.submit(0, { name: "status", payload: { on: true } }, "human").ok).toBe(true);
    expect(shown()).toBe(true);
    expect((rt.state as SoloState).v).toBe(v);
    expect(rt.submit(0, { name: "deal", payload: { n: 77, layout: "pagoda" } }, "human").ok).toBe(true);
    expect(shown()).toBe(true);
    const before = structuredClone(rt.state);
    expect(rt.submit(0, { name: "status", payload: { on: "yes" } }, "human").ok).toBe(false);
    expect(rt.state).toEqual(before);
    expect(rt.submit(0, { name: "status" }, "human").ok).toBe(true);
    expect(shown()).toBe(false);
    expect(game.manifest.settings!.some((s) => /status/i.test(s.key))).toBe(false);
    expect(game.manifest.quietIntents).toContain("status");
  });
});
