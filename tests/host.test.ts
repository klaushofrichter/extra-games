// The games on a real games-service Table Host: the lobby, the settings and the files the host
// serves (phones and logs: chess-host and backgammon-host). This is how a table runs them once the console has given them to it.
import { describe, expect, it } from "vitest";
import { useHost, type Host } from "./host-kit.ts";

let t: Host;
useHost((h) => (t = h));

describe("on a table host", () => {
  it("serves the board, phone and asset files, but never the rules or manifest", async () => {
    for (const f of ["board.js", "board.css", "deck.js", "assets/sounds.js"]) {
      const r = await fetch(`${t.base}/games/skat/${f}`);
      expect(r.status, f).toBe(200);
      expect(await r.text()).not.toContain("defineGame");
    }
    for (const f of ["rules.ts", "manifest.json", "assets/../rules.ts"]) expect((await fetch(`${t.base}/games/skat/${f}`)).status, f).toBe(404);
  });

  it("refuses Skat's settings outside the manifest's ranges, the deals' seed among them (E-056)", async () => {
    await t.joinDeck("Ann");
    await t.ok("POST", "/ai", {});
    await t.ok("POST", "/ai", {});
    for (const settings of [{ seed: -1 }, { seed: 1000000 }, { hands: "13" }, { hands: "2" }, { turnSeconds: 500 }, { nextSeconds: -5 }, { nextSeconds: 125 }]) {
      expect((await t.api("POST", "/game/select", { gameId: "skat", settings })).status, JSON.stringify(settings)).toBe(400);
    }
    for (const settings of [{ seed: 0 }, { seed: 999999 }, { hands: "1" }, { hands: "36" }, { nextSeconds: 0 }, { nextSeconds: 120 }])
      expect((await t.api("POST", "/game/select", { gameId: "skat", settings })).status, JSON.stringify(settings)).toBe(200);
  });
});
