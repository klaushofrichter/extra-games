// The solo game's background music (E-189): the table's choice of a style and a volume, set from the phone with a quiet
// intent (`music`) and kept in the solo state, so the board plays what the state says and a replay knows it. The
// rules only check and keep the choice; the board makes the sound (assets/music.js), and the table keeps the last
// choice in the game's data (`music`) for the next game: a new game starts without one, and the table's board sends
// the kept one as its first quiet intent.

/** The styles the phone offers, Random last (assets/music-gen.js has the same; a test keeps the two the same). */
export const MUSIC_STYLES = ["forest", "water", "guzheng", "bells", "random"] as const;
export type MusicStyle = (typeof MUSIC_STYLES)[number];
/** The volume's steps: 0 is no background sound. */
export const MUSIC_MAX_VOLUME = 5;
/** Klaus: "Default is '0'": silent until the player turns it up; Random as the style. */
export const DEFAULT_MUSIC: Music = { style: "random", volume: 0 };

export interface Music {
  style: MusicStyle;
  volume: number;
}

/** A payload's music, or the reason it is none. */
export function readMusic(p: Record<string, unknown> | undefined): Music | string {
  if (!p || typeof p !== "object") return "Choose a style and a volume";
  if (!MUSIC_STYLES.includes(p.style as MusicStyle)) return "No such music";
  const v = p.volume;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MUSIC_MAX_VOLUME) return `The music's volume is 0 to ${MUSIC_MAX_VOLUME}`;
  return { style: p.style as MusicStyle, volume: v };
}

/** Sets the music of a solo game: any time, also after the deal ended; not a move (a quiet intent). */
export function onMusic<S extends { music?: Music }>(s0: S, p: Record<string, unknown> | undefined): { state: S; events: [] } | { reject: string } {
  const m = readMusic(p);
  if (typeof m === "string") return { reject: m };
  const s = structuredClone(s0);
  s.music = m;
  return { state: s, events: [] };
}
