// How the map lies on the board and on a phone over many games: node scripts/leeward-run.ts map-study.ts [games]
import { bounds, fit } from "../games/leeward/assets/fit.js";
import { grow, type Way } from "./leeward-grow.ts";

const games = Number(process.argv[2] ?? 300);
const at = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
for (const [screen, room, steps] of [["board", { width: 1500, height: 796 }, undefined], ["phone", { width: 370, height: 480 }, [92, 78, 66, 56, 48]]] as const)
  for (const way of ["typical", "random", "long"] as Way[]) {
    const last: number[] = [], shrinks: number[] = [], scrollFrom: number[] = [];
    let left = 0;
    for (let g = 1; g <= games; g++) {
      const r = grow(g, way);
      left += r.left;
      let was: ReturnType<typeof fit> | null = null, s = 0, from = 0;
      for (let n = 1; n <= r.map.length; n++) {
        const now = fit(bounds(r.map.slice(0, n)), room, 0, steps && [...steps]);
        if (was && now.size !== was.size) s++;
        if (now.scroll && !from) from = n;
        was = now;
      }
      last.push(was!.size); shrinks.push(s); if (from) scrollFrom.push(from);
    }
    console.log(`${screen} ${way.padEnd(7)} tiles at the end: ${at(last, 0.5)} px (smallest 5%: ${at(last, 0.05)}) · shrinks ${at(shrinks, 0.5)} · scrolls in ${Math.round((100 * scrollFrom.length) / games)}% of games${scrollFrom.length ? `, from tile ${at(scrollFrom, 0.5)}` : ""} · tiles that fitted nowhere: ${(left / games).toFixed(2)} a game`);
  }
