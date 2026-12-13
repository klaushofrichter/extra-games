import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The board imports the platform's browser modules, so the function is read from its source.
const source = readFileSync(new URL("../games/copper-pipes/board.js", import.meta.url), "utf8");
const body = /export const aiThinkMs = (\(moveNo, seat\) => \{[\s\S]*?\n\};)/.exec(source)![1];
const aiThinkMs = new Function(`return ${body.replace(/;$/, "")}`)() as (moveNo: number, seat: number) => number;

describe("AI players seem to think 0.35 to 1.05 s (E-104, E-106)", () => {
  it("stays in range, varies from move to move, and is the same on every board", () => {
    const all: number[] = [];
    for (let move = 0; move < 60; move++) for (let seat = 0; seat < 8; seat++) all.push(aiThinkMs(move, seat));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(350);
    expect(Math.max(...all)).toBeLessThanOrEqual(1050);
    expect(Math.min(...all)).toBeLessThan(450);
    expect(Math.max(...all)).toBeGreaterThan(950);
    expect(new Set(all.map((t) => Math.floor(t / 70))).size).toBeGreaterThanOrEqual(10);
    expect(aiThinkMs(12, 3)).toBe(aiThinkMs(12, 3));
  });
});
