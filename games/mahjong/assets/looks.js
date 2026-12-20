// Mahjong's looks (E-170, docs/mahjong-plan.md sections 9 and 10): the tile designs and the backgrounds, a display
// choice kept on the table like FreeCell's card designs (the game's data, `design` and `background`, `"storage": true`),
// so the next game starts with them. The board's gear and the phones choose; every screen hears of a change at once.
// A table without the game's data (an older platform) keeps them as the board's display choices (`info.prefs`).
//
// A design with `images` is a picture per kind in assets/tiles/<id>/ (scripts/mahjong-tiles.py); one without is drawn
// by tiles.js. A background with `image` is assets/bg/<image>; one without is its `css` alone.

export const DESIGNS = [
  { id: "clear", name: "Clear", text: "High contrast, large marks: easy to read from far away." },
];

export const BACKGROUNDS = [
  { id: "plain", name: "Plain jade", text: "A calm green table.", css: "radial-gradient(ellipse at 50% 45%, #2e7a58 0%, #1f5d43 55%, #133d2c 100%)" },
  { id: "night", name: "Plain night", text: "A dark blue table.", css: "radial-gradient(ellipse at 50% 45%, #27406b 0%, #1a2c4d 55%, #0e1830 100%)" },
];

export const DEFAULT_DESIGN = "clear";
export const DEFAULT_BACKGROUND = "plain";

const valid = (list, id) => (list.some((x) => x.id === id) ? id : null);

/** The CSS background of a background id. */
export function backgroundCss(id) {
  const b = BACKGROUNDS.find((x) => x.id === id) ?? BACKGROUNDS[0];
  return b.image ? `url("/games/mahjong/assets/bg/${b.image}") center / cover no-repeat, ${b.css}` : b.css;
}

/**
 * Follows the table's looks: `apply({ design, background })` now and after every change (from this screen, another
 * screen, or the display choices). `choose(key, id, setPrefs?)` changes one for the whole table.
 */
export function watchLooks(ctx, apply) {
  let gone = false, retry = 0, prefs = {}, shown = "";
  const stored = { design: undefined, background: undefined };
  const current = () => ({
    design: valid(DESIGNS, stored.design) ?? valid(DESIGNS, prefs.design) ?? DEFAULT_DESIGN,
    background: valid(BACKGROUNDS, stored.background) ?? valid(BACKGROUNDS, prefs.background) ?? DEFAULT_BACKGROUND,
  });
  const emit = () => {
    const c = current();
    const key = `${c.design}|${c.background}`;
    if (key === shown || gone) return;
    shown = key;
    apply(c);
  };
  const read = () => {
    if (!ctx.store) return;
    Promise.all([ctx.store.get("design"), ctx.store.get("background")]).then(
      ([d, b]) => {
        stored.design = d;
        stored.background = b;
        emit();
      },
      () => {
        if (!gone) retry = setTimeout(read, 3000);
      },
    );
  };
  read();
  const stop = ctx.store?.onChange?.((key, value) => {
    if (key === "design" || key === "background") (stored[key] = value), emit();
    else if (key === null) read();
  });
  emit();
  return {
    /** Call with every `info`: the display choices, where the table keeps no game data. */
    info(i) {
      prefs = i?.prefs ?? {};
      emit();
    },
    current,
    async choose(key, id, setPrefs) {
      if (!ctx.store) return setPrefs?.({ [key]: id });
      const before = stored[key];
      stored[key] = id;
      emit();
      let r;
      try {
        r = await ctx.store.set(key, id);
      } catch {}
      if (!r?.ok) {
        stored[key] = before;
        emit();
        if (setPrefs) setPrefs({ [key]: id });
        else ctx.toast?.("The table could not keep that just now");
      }
    },
    destroy() {
      gone = true;
      clearTimeout(retry);
      stop?.();
    },
  };
}
