import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { soakRuns, soakStyles } from "../scripts/soak-styles.ts";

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
  it("plays Skat's strong AI in a few games only, beside the basic one in every game", () => {
    expect(soakRuns("skat", ["basic", "strong"], 200)).toEqual([
      { styles: ["basic"], games: 200, slow: false },
      { styles: ["basic", "strong"], games: 4, slow: true },
    ]);
    // the expert (E-064): one game per player count, beside the others, with a larger budget
    expect(soakRuns("skat", ["basic", "strong", "expert"], 200)).toEqual([
      { styles: ["basic"], games: 200, slow: false },
      { styles: ["basic", "strong"], games: 4, slow: true },
      { styles: ["basic", "strong", "expert"], games: 1, slow: true, budget: 15 },
    ]);
    expect(soakRuns("skat", ["basic", "expert"], 200)).toEqual([
      { styles: ["basic"], games: 200, slow: false },
      { styles: ["basic", "expert"], games: 1, slow: true, budget: 15 },
    ]);
    // Leeward's expert (E-317), too
    expect(soakRuns("leeward", ["easy", "clever", "expert"], 200)).toEqual([
      { styles: ["easy", "clever"], games: 200, slow: false },
      { styles: ["easy", "clever", "expert"], games: 1, slow: true, budget: 15 },
    ]);
    expect(soakRuns("backgammon", ["beginner", "strong"], 200)).toEqual([{ styles: ["beginner", "strong"], games: 200, slow: false }]);
  });
});
