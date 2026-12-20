// Mahjong's board (E-163, E-166, E-170): one game, two modes by the number of players. Alone: Mahjong solitaire,
// played on the board (assets/board-solo.js). Four players: the table of the Hong Kong game (assets/board-hk.js). This
// module picks the one the view is for and passes everything on; it keeps the table's looks (the tile design and the
// background, assets/looks.js) for both, and offers them in the board's gear.
import { useStyles } from "/shared/board-kit.js";
import { soloBoard } from "/games/mahjong/assets/board-solo.js";
import { hkBoard } from "/games/mahjong/assets/board-hk.js";
import { BACKGROUND_CHOICES, backgroundCss, BACKGROUNDS, DESIGNS, RANDOM, sideOf, watchLooks } from "/games/mahjong/assets/looks.js";
import { setTileDesign } from "/games/mahjong/assets/tiles.js";
import { loadSounds } from "/games/mahjong/assets/sounds.js";

export function mount(root, ctx) {
  useStyles("/games/mahjong/board.css");
  const box = document.createElement("div");
  box.className = "mj-root";
  box.dataset.mahjong = "";
  root.appendChild(box);
  // The plaque of the seat plates and the platform's buttons (E-179), through assetUrl so remote boards get it too.
  const plaque = ctx.assetUrl ? `url("${ctx.assetUrl("plaque.webp")}")` : "";
  if (plaque) box.style.setProperty("--mj-plaque", plaque), document.body.style.setProperty("--mj-plaque", plaque);
  if (ctx.assetUrl) loadSounds(ctx.assetUrl);
  let mode = null, inner = null, view = null, events = [], info = null;
  const looks = watchLooks(ctx, ({ design, background, choice }) => {
    setTileDesign(design);
    box.dataset.design = design;
    box.dataset.background = background;
    box.dataset.backgroundChoice = choice;
    box.style.background = backgroundCss(background);
    box.style.setProperty("--mj-side", sideOf(design));
    if (inner && view) inner.redraw();
  });
  return {
    update(v, ev, i) {
      if (!v) return;
      view = v;
      info = i;
      events = ev;
      looks.info(i);
      looks.drawn(v.background);
      if (v.mode !== mode) {
        inner?.destroy();
        mode = v.mode;
        box.dataset.mode = mode;
        inner = mode === "solo" ? soloBoard(box, ctx) : hkBoard(box, ctx);
      }
      inner.update(v, events, i);
    },
    whenIdle: () => inner?.whenIdle() ?? Promise.resolve(),
    gesture: (seat, data) => inner?.gesture?.(seat, data),
    settings(a) {
      const now = looks.current();
      const items = [];
      if (DESIGNS.length > 1)
        items.push({
          type: "choice", label: "Tiles", value: now.design, hint: "The tiles' design, on the board and the phones. Kept for the next games.",
          options: DESIGNS.map((d) => ({ value: d.id, label: d.name, hint: d.text })),
          onChange: (id) => looks.choose("design", id, a?.setPrefs),
        });
      if (BACKGROUNDS.length > 1)
        items.push({
          type: "choice", label: "Background", value: now.background, hint: "The table under the tiles. Kept for the next games.",
          options: BACKGROUND_CHOICES.map((b) => ({
            value: b.id, label: b.name,
            hint: b.id === RANDOM && view?.background ? `${b.text} This game: ${BACKGROUNDS.find((x) => x.id === view.background)?.name ?? "Jade felt"}.` : b.text,
          })),
          onChange: (id) => looks.choose("background", id, a?.setPrefs),
        });
      return [...items, ...(inner?.settings(a) ?? [])];
    },
    destroy() {
      looks.destroy();
      inner?.destroy();
      box.remove();
      if (!document.querySelector(".mj-root[data-mahjong]")) document.body.style.removeProperty("--mj-plaque");
    },
  };
}
