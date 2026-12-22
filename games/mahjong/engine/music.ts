// The solo game's background music (E-189): the table's choice of a style and a volume, set from the phone with a quiet
// intent (`music`) and kept in the solo state, so the board plays what the state says and a replay knows it. The
// rules only check and keep the choice; the board makes the sound (assets/music.js), and the table keeps the last
// choice in the game's data (`music`) for the next game: a new game starts without one, and the table's board sends
// the kept one as its first quiet intent. E-191: the board's gear sets it too (the board intent `rule`, `{ music }`),
// and the rules move Random on (a timer every RANDOM_EVERY seconds), so every screen knows the style that plays.

import { MAX_VOLUME, MUSIC_CHOICES, pickStyle, RANDOM_EVERY } from "../assets/music-choice.js";

export interface Music {
  /** One of MUSIC_CHOICES. */
  style: string;
  volume: number;
  /** Random's period (E-191): the rules move it on every RANDOM_EVERY seconds, so the board, the phone and a replay
   *  agree on the style that plays. Absent: 0. */
  period?: number;
}

/** The rules' timer moving Random on. */
export const MUSIC_TIMER = "music";

/** What the views carry: the choice, Random's period and the style that plays now (`playing`), or null. */
export function musicView(m: Music | undefined, deal: number) {
  if (!m) return null;
  const period = m.period ?? 0;
  return { style: m.style, volume: m.volume, period, playing: pickStyle(m.style, deal, period) };
}

/** A payload's music, or the reason it is none. */
export function readMusic(p: Record<string, unknown> | undefined): Music | string {
  if (!p || typeof p !== "object") return "Choose a style and a volume";
  if (!MUSIC_CHOICES.includes(p.style as string)) return "No such music";
  const v = p.volume;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAX_VOLUME) return `The music's volume is 0 to ${MAX_VOLUME}`;
  return { style: p.style as string, volume: v };
}

const randomOn = (m: Music | undefined) => !!m && m.style === "random" && m.volume > 0;

interface Timers {
  setTimer(id: string, ms: number): void;
  clearTimer(id: string): void;
}

/**
 * Sets the music of a solo game: any time, also after the deal ended; not a move (a quiet intent from the phone, or
 * `rule` from the board's gear, E-191). Random keeps its period while it stays Random; the rules' timer moves it on
 * (E-191: the phone shows the style Random plays).
 */
export function onMusic<S extends { music?: Music }>(s0: S, p: Record<string, unknown> | undefined, ctx?: Timers): { state: S; events: [] } | { reject: string } {
  const m = readMusic(p);
  if (typeof m === "string") return { reject: m };
  const s = structuredClone(s0);
  const was = s0.music;
  if (m.style === "random" && was?.style === "random" && was.period) m.period = was.period;
  s.music = m;
  if (randomOn(m) && !randomOn(was)) ctx?.setTimer(MUSIC_TIMER, RANDOM_EVERY * 1000);
  else if (!randomOn(m) && randomOn(was)) ctx?.clearTimer(MUSIC_TIMER);
  return { state: s, events: [] };
}

/** Random's timer: the next period, and the timer again while Random plays. */
export function onMusicTimer<S extends { music?: Music }>(s0: S, ctx: Timers): { state: S; events: { name: string; data?: unknown }[] } {
  if (!randomOn(s0.music)) return { state: s0, events: [] };
  const s = structuredClone(s0);
  s.music = { ...s.music!, period: (s.music!.period ?? 0) + 1 };
  ctx.setTimer(MUSIC_TIMER, RANDOM_EVERY * 1000);
  return { state: s, events: [] };
}
