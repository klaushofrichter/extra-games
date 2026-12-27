// Runs a script that loads the game, with `@game-table/sdk` mapped to games-service's SDK as the table host does.
//   node scripts/leeward-run.ts duel.ts 30
import { registerHooks } from "node:module";
const sdk = new URL("../.games-service/packages/sdk/src/", import.meta.url);
registerHooks({ resolve: (name, context, next) => next(name === "@game-table/sdk" ? new URL("index.ts", sdk).href : name === "@game-table/sdk/cards" ? new URL("cards.ts", sdk).href : name, context) });
const [script] = process.argv.splice(2, 1);
await import(`./leeward-${script}`);
