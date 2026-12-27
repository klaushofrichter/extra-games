// The painter at work beside the page: as a worker where the browser has one, so that nothing on the screen waits for a
// picture, else in the page itself. It gets the map and sends back the tiles whose picture has changed.
import { painter, pictures } from "./paint.js";

/** Does the work: `post` gets { key, picture, plan, depths, flow } for each tile whose picture changed. */
export function atWork(post) {
  let brush = null, options = null, map = [], shown = new Map(), busy = false, from = [0, 0];
  async function run() {
    if (busy) return;
    busy = true;
    try {
      const art = await pictures();
      brush ??= painter(art, options);
      for (;;) {
        brush.setMap(map);
        // The tiles nearest to where the player looks come first.
        const next = map.filter((t) => shown.get(`${t.x},${t.y}`) !== brush.sign(t.x, t.y, 2)).sort((a, b) => Math.hypot(a.x - from[0], a.y - from[1]) - Math.hypot(b.x - from[0], b.y - from[1]))[0];
        if (!next) break;
        const key = `${next.x},${next.y}`, sig = brush.sign(next.x, next.y, 2), c = brush.paint(next.x, next.y), picture = c.transferToImageBitmap ? c.transferToImageBitmap() : c;
        shown.set(key, sig);
        post({ key, picture, plan: options.alive ? brush.plan(next.x, next.y) : null, depths: options.alive ? brush.depths(next.x, next.y) : null }, picture instanceof HTMLCanvas() ? [] : [picture]);
        await new Promise((ok) => setTimeout(ok)); // a newer map may have come
      }
    } catch (e) {
      post({ error: String(e?.message ?? e) });
    }
    busy = false;
  }
  return (m) => {
    if (m.options) { options = m.options; brush = null; shown = new Map(); }
    if (m.map) {
      map = m.map;
      const here = new Set(map.map((t) => `${t.x},${t.y}`));
      for (const k of shown.keys()) if (!here.has(k)) shown.delete(k);
    }
    if (m.from) from = m.from;
    if (options && map.length) run();
  };
}
const HTMLCanvas = () => (typeof HTMLCanvasElement === "undefined" ? class {} : HTMLCanvasElement);

/** Opens a studio: `send(message)` and `close()`; `got` hears what is painted. */
export function studio(got) {
  let worker = null, here = null;
  const queue = [];
  const inPage = () => { worker?.terminate(); worker = null; here = atWork(got); for (const m of queue) here(m); };
  try {
    if (typeof OffscreenCanvas === "undefined") throw 0;
    worker = new Worker("/games/leeward/assets/studio-worker.js", { type: "module" });
    worker.onmessage = (e) => (e.data.error ? inPage() : got(e.data));
    worker.onerror = inPage;
  } catch { inPage(); }
  return {
    send(m) {
      // What a studio in the page would need to begin: the options and the newest map.
      if (m.options) queue.length = 0;
      if (queue.length > 1) queue.splice(1);
      queue.push(m);
      worker ? worker.postMessage(m) : here(m);
    },
    close() { worker?.terminate(); here?.({ map: [] }); },
  };
}
