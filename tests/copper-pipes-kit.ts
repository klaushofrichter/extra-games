// What Copper Pipes' tests share: AI players for every seat, and playing a game out with them.
import { createRng } from "../.games-service/packages/sdk/src/index.ts";
import type { State } from "../games/copper-pipes/rules.ts";

export const CHARS = ["cautious", "longpipe", "boiler", "saboteur"];
/** The options of n AI players: the characters in turn, all of one level. */
export const aiOpts = (n: number, level = "normal") => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { level, character: CHARS[i % 4] }]));
/** Plays on with the AI players until the end; `check` sees every state. */
export function playOut(rt: any, seed = 1, check?: (s: State) => void) {
  const rng = createRng(seed);
  for (let g = 0; !rt.over && g < 200; g++) {
    const st = rt.state as State;
    check?.(st);
    const m = rt.aiIntent(st.turn, rng);
    if (!m) throw new Error("no move");
    const r = rt.submit(st.turn, m, "ai");
    if (!r.ok) throw new Error(r.reason);
  }
  check?.(rt.state);
}
