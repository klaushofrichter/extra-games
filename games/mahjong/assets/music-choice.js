// The solo game's background music (E-189): the styles, the volume's steps, and which style Random plays. Shared by the
// rules (engine/music.ts), the board and the phone; assets/music-gen.js makes the sound.

export const STYLES = [
  { id: "forest", name: "Forest", text: "Birds, wind and leaves." },
  { id: "water", name: "Water", text: "A flowing stream." },
  { id: "guzheng", name: "Zither", text: "A guzheng playing slow phrases in a five-note scale." },
  { id: "bells", name: "Bells", text: "Wind chimes, and now and then a singing bowl." },
];
export const RANDOM = "random";
/** The choices, Random last. The phone offers the
 *  four styles, the board's gear Random too (E-191). */
export const MUSIC_CHOICES = [...STYLES.map((s) => s.id), RANDOM];
export const CHOICE_NAMES = { ...Object.fromEntries(STYLES.map((s) => [s.id, s.name])), [RANDOM]: "Random" };
export const MAX_VOLUME = 5;
export const DEFAULT_MUSIC = { style: RANDOM, volume: 0 };
/** Random plays one style a deal, and another after this many seconds (the rules' timer moves it on, E-191). */
export const RANDOM_EVERY = 8 * 60;

/** FNV-1a, 32 bits. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** The style to play for a choice: Random draws one from the deal number, and another every RANDOM_EVERY seconds. */
export function pickStyle(choice, deal, period = 0) {
  if (choice !== RANDOM) return STYLES.some((s) => s.id === choice) ? choice : STYLES[0].id;
  let k = hash(`music|${deal}`) % STYLES.length;
  for (let p = 1; p <= period; p++) k = (k + 1 + (hash(`music|${deal}|${p}`) % (STYLES.length - 1))) % STYLES.length;
  return STYLES[k].id;
}
