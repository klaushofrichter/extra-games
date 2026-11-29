import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { soakStyles } from "../scripts/soak-styles.ts";

describe("the soak's AI styles (E-059)", () => {
  it("leaves out styles that ask a service on the internet, unless asked to", () => {
    const chess = JSON.parse(readFileSync(new URL("../games/chess/manifest.json", import.meta.url), "utf8"));
    const values = chess.ai.options.find((o: { key: string }) => o.key === "engine").values;
    expect(soakStyles("chess", values, false)).toEqual(["own engine"]);
    expect(soakStyles("chess", values, true)).toEqual(values);
    expect(soakStyles("backgammon", ["beginner", "strong"], false)).toEqual(["beginner", "strong"]);
  });
  it("the soak plays the first AI option, which for Chess is the engine", () => {
    const chess = JSON.parse(readFileSync(new URL("../games/chess/manifest.json", import.meta.url), "utf8"));
    expect(chess.ai.options[0].key).toBe("engine");
  });
});
