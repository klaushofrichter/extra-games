// What the tests of Lights On share: a game that has begun, as the table begins it (Start, then the light's draw).
import type { State } from "../games/lights-on/engine/core.ts";
import { start } from "./harness.ts";

export function begun(...args: Parameters<typeof start>) {
  const r = start(...args);
  if ((r.rt.state as unknown as State).phase === "starter") {
    r.rt.skipTimer("start");
    r.clock.advance();
  }
  return r;
}
