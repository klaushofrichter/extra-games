// Skat's bid hint, the Strong AI's view (E-068): the strong player's valuation of one hand (assets/hint.js, bundled
// from ai/hint.ts) in a Web Worker, so the phone stays responsive while it thinks. The phone sends its own view
// ({ id, view }) and gets progress ({ id, progress: 0…1 }) and then the result ({ id, options, ms }), or { id, error }.
// The phone stops the worker (terminate) when the hand or the bidding moves on.
import { strongOptions } from "./hint.js";

self.onmessage = (e) => {
  const { id, view } = e.data ?? {};
  try {
    const start = performance.now();
    let shown = -1;
    const options = strongOptions(view, (done, total) => {
      const pct = Math.floor((100 * done) / total);
      if (pct !== shown) self.postMessage({ id, progress: done / total }), (shown = pct);
    });
    self.postMessage({ id, options, ms: Math.round(performance.now() - start) });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message ?? err) });
  }
};
