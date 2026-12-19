// Mahjong's board (E-163, E-166): one game, two modes by the number of players. Alone: Mahjong solitaire, played on the
// board (assets/board-solo.js). Four players: the table of the Hong Kong game (assets/board-hk.js). This module picks
// the one the view is for and passes everything on.
import { useStyles } from "/shared/board-kit.js";
import { soloBoard } from "/games/mahjong/assets/board-solo.js";
import { hkBoard } from "/games/mahjong/assets/board-hk.js";

export function mount(root, ctx) {
  useStyles("/games/mahjong/board.css");
  const box = document.createElement("div");
  box.className = "mj-root";
  root.appendChild(box);
  let mode = null, inner = null;
  return {
    update(view, events, info) {
      if (!view) return;
      if (view.mode !== mode) {
        inner?.destroy();
        mode = view.mode;
        box.dataset.mode = mode;
        inner = mode === "solo" ? soloBoard(box, ctx) : hkBoard(box, ctx);
      }
      inner.update(view, events, info);
    },
    whenIdle: () => inner?.whenIdle() ?? Promise.resolve(),
    settings: (a) => inner?.settings(a) ?? [],
    destroy() {
      inner?.destroy();
      box.remove();
    },
  };
}
