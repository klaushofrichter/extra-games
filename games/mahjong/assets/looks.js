// Mahjong's looks (E-170, docs/mahjong-plan.md sections 9 and 10): the tile designs and the backgrounds, a display
// choice kept on the table like FreeCell's card designs (the game's data, `design` and `background`, `"storage": true`),
// so the next game starts with them. The board's gear and the phones choose; every screen hears of a change at once.
// A table without the game's data (an older platform) keeps them as the board's display choices (`info.prefs`).
//
// A design with `images` is a sheet of pictures, assets/tiles/<id>.webp (scripts/mahjong-tiles.py); one without is drawn
// by tiles.js. A background with `image` is assets/bg/<image>; one without is its `css` alone.
//
// The background's choice may also be Random (E-182, the default): then the board shows the one the game drew at its
// start (the board view's `background`, drawn by the rules from the game's random numbers), a new one every game.
//
// E-191: *Highlight free tiles* (solo; was the board's display choice *Show free tiles*, `info.prefs.showFree`) is kept
// the same way (`highlightFree`, on unless turned off), so the board's gear and the phone's switch are one choice.

export const DESIGNS = [
  { id: "ivory", name: "Ivory", text: "Polished ivory with inked characters, painted flowers and seasons, a deep green back.", images: true, side: "#cbb58a" },
  { id: "jade", name: "Jade", text: "Pale jade in gold rims, a carved green back.", images: true, side: "#8db49a" },
  { id: "lacquer", name: "Lacquer", text: "Warm white faces lined in red, a red lacquer back with gold.", images: true, side: "#9c2a22" },
  { id: "clear", name: "Clear", text: "High contrast, large marks: easy to read from far away.", side: "#b6a274" },
];

/**
 * The table under the tiles (E-171): five made for Mahjong and a plain one (lightest for a slow board). `button` names
 * the style of the platform's Lobby, Show result and Awards buttons on it (E-187, board.css by data-background).
 */
export const BACKGROUNDS = [
  { id: "jade", name: "Jade felt", text: "Green felt in a carved rosewood frame.", image: "jade.webp", css: "#14563a", button: "rosewood frame, gold inlay, green felt" },
  { id: "lantern", name: "Lantern night", text: "Deep blue silk, red lanterns and plum blossom in the corners.", image: "lantern.webp", css: "#16233f", button: "navy silk, red edge, plum sprig" },
  { id: "bamboo", name: "Bamboo mat", text: "A woven bamboo mat with leaves at the edges.", image: "bamboo.webp", css: "#d8c49a", button: "woven straw tag, bamboo leaf" },
  { id: "lacquer", name: "Red lacquer", text: "A red lacquer table with a gold dragon border.", image: "lacquer.webp", css: "#6e1310", button: "red lacquer, double gold rule, cloud scroll" },
  { id: "ink", name: "Ink mountains", text: "Pale paper with ink-wash mountains at the sides.", image: "ink.webp", css: "#efe7d4", button: "ink-wash brush stroke" },
  { id: "plain", name: "Plain", text: "A calm green table, no picture.", css: "radial-gradient(ellipse at 50% 45%, #2e7a58 0%, #1f5d43 55%, #133d2c 100%)", button: "frosted glass pill" },
];

/** The background's choices: Random first, then every background. */
export const RANDOM = "random";
export const BACKGROUND_CHOICES = [
  { id: RANDOM, name: "Random", text: "A different picture for every game: one of the five made for Mahjong." },
  ...BACKGROUNDS,
];
/** What Random draws from (engine/tiles.ts's RANDOM_BACKGROUNDS; a test keeps the two the same). */
export const RANDOM_BACKGROUNDS = BACKGROUNDS.filter((b) => b.image).map((b) => b.id);

export const DEFAULT_DESIGN = "ivory";
export const DEFAULT_BACKGROUND = RANDOM;
/** The table's looks kept in the game's data (the store's keys). */
const KEYS = ["design", "background", "highlightFree"];

/** The colour of a tile's side (its thickness) in a design. */
export const sideOf = (id) => (DESIGNS.find((d) => d.id === id) ?? DESIGNS[0]).side;

const valid = (list, id) => (list.some((x) => x.id === id) ? id : null);

/** The CSS background of a background id. */
export function backgroundCss(id) {
  const b = BACKGROUNDS.find((x) => x.id === id) ?? BACKGROUNDS[0];
  return b.image ? `url("/games/mahjong/assets/bg/${b.image}") center / cover no-repeat, ${b.css}` : b.css;
}

/** The background to show for a choice: Random shows the game's drawn one (Jade felt until the game says). */
export const shownBackground = (choice, drawn) => (choice === RANDOM ? valid(BACKGROUNDS, drawn) ?? BACKGROUNDS[0].id : choice);

/**
 * Follows the table's looks: `apply({ design, background, choice, highlightFree })` now and after every change (from
 * this screen, another screen, or the display choices); `background` is the one to show, `choice` the table's (maybe
 * Random).
 * `choose(key, id, setPrefs?)` changes one for the whole table; `drawn(id)` gives the game's drawn background.
 */
export function watchLooks(ctx, apply) {
  let gone = false, retry = 0, prefs = {}, shown = "", drawnBg = null;
  const stored = { design: undefined, background: undefined, highlightFree: undefined };
  const bool = (x) => (typeof x === "boolean" ? x : null);
  const current = () => ({
    design: valid(DESIGNS, stored.design) ?? valid(DESIGNS, prefs.design) ?? DEFAULT_DESIGN,
    background: valid(BACKGROUND_CHOICES, stored.background) ?? valid(BACKGROUND_CHOICES, prefs.background) ?? DEFAULT_BACKGROUND,
    highlightFree: bool(stored.highlightFree) ?? bool(prefs.highlightFree) ?? bool(prefs.showFree) ?? true,
  });
  const emit = () => {
    const c = current();
    const background = shownBackground(c.background, drawnBg);
    const key = `${c.design}|${c.background}|${background}|${c.highlightFree}`;
    if (key === shown || gone) return;
    shown = key;
    apply({ design: c.design, background, choice: c.background, highlightFree: c.highlightFree });
  };
  const read = () => {
    if (!ctx.store) return;
    Promise.all(KEYS.map((k) => ctx.store.get(k))).then(
      (got) => {
        KEYS.forEach((k, n) => (stored[k] = got[n]));
        emit();
      },
      () => {
        if (!gone) retry = setTimeout(read, 3000);
      },
    );
  };
  read();
  const stop = ctx.store?.onChange?.((key, value) => {
    if (KEYS.includes(key)) (stored[key] = value), emit();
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
    /** The background shown now: the choice, or Random's drawn one (E-191: the phone's pulldown shows it). */
    shown: () => shownBackground(current().background, drawnBg),
    /** The background the game drew (the views' `background`), shown while the choice is Random. */
    drawn(id) {
      drawnBg = id ?? null;
      emit();
    },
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
