// A phone's view for the browser check of the Warp drive on the Fly list (E-148): Klaus (seat 0) has the Warp drive and
// two passengers whose route jumps the unclaimed lane from his home star to a neighbour; the second also gets a made-up
// route without a jump (only the phone's display is checked, nothing is locked in). Prints {view, info} as JSON. Usage: node scripts/e2e/nebula_warp_view.ts
import { registerHooks } from "node:module";

// The same mapping the table host makes for `@game-table/sdk` (as vitest.config.ts does).
const sdk = (f: string) => new URL(`../../.games-service/packages/sdk/src/${f}`, import.meta.url).href;
registerHooks({
  resolve: (spec, ctx, next) =>
    spec === "@game-table/sdk" ? next(sdk("index.ts"), ctx) : spec === "@game-table/sdk/cards" ? next(sdk("cards.ts"), ctx) : next(spec, ctx),
});
const { graphOf, SPECIES } = await import("../../games/nebula-express/engine/core.ts");
const { seatView } = await import("../../games/nebula-express/engine/game.ts");
const { loadGame, start } = await import("../../tests/harness.ts");
type State = import("../../games/nebula-express/engine/game.ts").State;

const game = await loadGame("nebula-express");
const { rt } = start(game, 2, { map: "ring" });
let s = rt.state as State;
if (s.phase === "starter") {
  rt.skipTimer(`pick${s.order[0]}`);
  rt.skipTimer("start");
  s = rt.state as State;
}
if (s.phase !== "orders") throw new Error(`not in orders: ${s.phase}`);
const c = s.companies[0];
c.modules = ["warp"];
c.credits = 30;
const g = graphOf(s.map);
const near = g.lanes.flatMap(([a, b]) => (a === c.home ? [b] : b === c.home ? [a] : []));
// Plain species (no trait that refuses a jump or a toll).
const plain = SPECIES.flatMap((sp, i) => (["shy", "penny", "avoids", "loves", "sight", "thrill"].includes(sp.trait.t) ? [] : [i]));
c.hand.slice(0, 2).forEach((id, k) => Object.assign(s.cards[id], { from: c.home, to: near[k], species: plain[k % plain.length] }));
const view = seatView(s, 0) as any;
const warped = view.hand.filter((h: any) => h.routes.some((r: any) => r.warp > 0));
if (warped.length < 2) throw new Error(`only ${warped.length} passengers with a warp route`);
view.hand.find((h: any) => h.id === warped[1].id).routes.push({ ...warped[1].routes[0], warp: 0, tag: "cheap" });
const info = { players: [{ seat: 0, name: "Klaus", color: "#58C4DD" }, { seat: 1, name: "Jo" }], viewEdge: "south", boardEdge: "south" };
process.stdout.write(JSON.stringify({ view, info }));
