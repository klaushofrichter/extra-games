// Orbit Burn's sounds (E-240), on the board only: all recordings are in one file, assets/sounds.mp3, decoded once and played
// through the board kit's playSound, so the table's sound setting applies.
import { audio, playSound } from "/shared/board-kit.js";

/**
 * Seconds and gain of every sound, in the file's order (scripts/orbit-burn-sounds.sh), 0.2 s of silence after each. They are
 * all about as loud; what is heard most is soft.
 */
export const SOUNDS = {
  flight: [2.4, 0.5], // the engines, as long as the ship flies
  clack: [0.3, 0.35], // a card is put down or turned over
  lit: [0.7, 0.25], // the spaces light up
  boost: [1.7, 0.55], // a modifier is used
  blocked: [0.9, 0.55], // no way through
  land: [0.9, 0.4], // a ship takes its place on the grid
  refuel: [1.7, 0.55], // at the station
  flyby: [2.1, 0.6], // over the line
  win: [3.7, 0.6], // the race is over
  out: [2.3, 0.45], // a ship gives up
};
const from = {};
let end = 0, buffer = null, loading = null;
for (const [name, [long]] of Object.entries(SOUNDS)) { from[name] = end; end += long + 0.2; }

export function loadSounds(url) {
  loading ??= (async () => {
    try {
      const ac = audio(), res = ac && (await fetch(url("sounds.mp3")));
      if (res?.ok) buffer = await ac.decodeAudioData(await res.arrayBuffer());
    } catch {}
  })();
  return loading;
}

/** `ms`: fades out after that long. `rate`: faster and higher, or slower and lower. `times`, `gap`: again and again, `gap` seconds apart. */
export function cue(info, name, { ms = 0, rate = 1, times = 1, gap = 0.09 } = {}) {
  playSound(info, name, (ac, t, out) => {
    if (!buffer) return;
    const g = ac.createGain(), [long, gain] = SOUNDS[name];
    g.gain.value = gain;
    g.connect(out);
    for (let k = 0; k < times; k++) {
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate * (1 + ((k * 5) % 3) * 0.04);
      src.connect(g);
      src.start(t + k * gap, from[name], long + 0.1);
      if (ms) src.stop(t + ms / 1000 + 0.5);
    }
    if (ms) g.gain.setTargetAtTime(0.0001, t + ms / 1000, 0.12);
  });
}
