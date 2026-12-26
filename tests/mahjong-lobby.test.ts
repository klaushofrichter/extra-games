// Mahjong's Lobby button in the style of the background (E-187): every background has a style of its own in board.css
// (by the board root's data-background, so Random's drawn one and a change from the gear restyle it), each ornament it
// uses is in the game's assets and small, and the override stays inside Mahjong's board (body:has(.mj-root[data-mahjong])).
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-ignore: a plain browser module of the game, with no types
import { BACKGROUNDS } from "../games/mahjong/assets/looks.js";
import { ROOT } from "./harness.ts";

const GAME = join(ROOT, "games", "mahjong");
const css = readFileSync(join(GAME, "board.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const BUTTONS = ":is(#lobby-button, #result-button, #stats-button)";

/** The declarations of the rule for one background ("" for the defaults every background starts from). */
function rule(bg: string): string | null {
  const sel = bg ? `body:has(.mj-root[data-mahjong][data-background="${bg}"]) ${BUTTONS}` : `body:has(.mj-root[data-mahjong]) ${BUTTONS}`;
  const at = css.indexOf(`${sel} {`);
  return at < 0 ? null : css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
}

describe("the Lobby button follows the background (E-187)", () => {
  it("every background names its button's style", () => {
    for (const b of BACKGROUNDS as { id: string; button?: string }[]) expect(b.button, b.id).toBeTruthy();
  });

  it("every background has a button style in board.css, Jade felt the defaults", () => {
    expect(rule("")).toBeTruthy();
    const looks = new Set<string>();
    for (const { id } of BACKGROUNDS as { id: string }[]) {
      const own = id === "jade" ? rule("") : rule(id);
      expect(own, `a style for the ${id} background`).toBeTruthy();
      looks.add(own!.replace(/\s+/g, " "));
    }
    expect(looks.size).toBe(BACKGROUNDS.length);
  });

  it("every ornament is in the assets and small", () => {
    const urls = [...css.matchAll(/url\("(assets\/lobby\/[^"]+)"\)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThanOrEqual(4);
    for (const u of urls) expect(statSync(join(GAME, u)).size, u).toBeLessThan(16 * 1024);
  });

  it("the override touches only Mahjong's board", () => {
    for (const m of css.matchAll(/([^{}]*#(?:lobby|result|stats)-button[^{}]*)\{/g))
      for (const sel of m[1].split(/,(?![^(]*\))/)) expect(sel.trim(), sel).toMatch(/^body:has\(\.mj-root\[data-mahjong\]/);
  });
});

describe("the winning panel follows the background (E-282)", () => {
  it("every background has a panel of its own, for the four-player result and the solo note alike", () => {
    const looks = new Set<string>();
    for (const { id } of BACKGROUNDS as { id: string }[]) {
      const at = css.indexOf(`.mj-root[data-background="${id}"] :is(.mjb-panel, .mjs-note.won) {`);
      expect(at, `a panel for the ${id} background`).toBeGreaterThan(-1);
      looks.add(css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at)));
    }
    expect(looks.size).toBe(BACKGROUNDS.length);
  });

  it("so do the solo game's other notes and its status bar (E-283)", () => {
    for (const { id } of BACKGROUNDS as { id: string }[]) expect(css, id).toContain(`.mj-root[data-background="${id}"] :is(.mjs-note:not(.won), .mjs-status, .mjs-music-hint) {`);
  });

  it("the pictures it uses are the background's own", () => {
    for (const m of css.matchAll(/data-background="(\w+)"\] :is\(\.mjb-panel, \.mjs-note\.won\) \{([^}]*)\}/g))
      for (const u of m[2].matchAll(/url\("assets\/bg\/(\w+)\.webp"\)/g)) expect(u[1]).toBe(m[1]);
  });
});
