// Leeward's sounds, on the board only: short recordings (assets/sounds, made for this game), played through the board
// kit's playSound, so the table's sound setting applies. Waves and wind are a loop the table can turn off.
import { audio, ping, playSound } from "/shared/board-kit.js";

export const GAINS = { splash1: 0.8, splash2: 0.8, splash3: 0.8, wave: 0.7, gurgle: 0.6, cannon: 0.45, saucer: 0.28, countdown: 0.5, launch: 0.32, zeppelin: 0.4, concorde: 0.4, dragon: 0.5, drip: 0.45, knock: 0.7, flag: 0.7, conch: 0.45, whale: 0.55, dolphin: 0.5, gull1: 0.4, gull2: 0.4, gull3: 0.35, chime: 0.6, marimba: 0.6 };
/** Those that keep time with each other and with what is seen. */
const EXACT = new Set(["saucer", "countdown", "launch", "concorde", "dragon"]);
const BEACH = 0.32;
const buffers = new Map();
let loading = null;
export function loadSounds() {
  return (loading ??= Promise.all([...Object.keys(GAINS), "beach"].map(async (name) => {
    try {
      const ac = audio(), res = ac && (await fetch(`/games/leeward/assets/sounds/${name}.mp3`));
      if (res?.ok) buffers.set(name, await ac.decodeAudioData(await res.arrayBuffer()));
    } catch { /* a soft tone plays instead */ }
  })));
}
/** Plays a cue, `after` seconds from now. */
export function cue(info, name, after = 0, loud = 1) {
  playSound(info, name, (ac, t, out) => {
    const buf = buffers.get(name);
    if (!buf) return ping(ac, out, t + after, { freq: 330, partials: [1, 2], decay: 0.2, gain: 0.12 });
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = GAINS[name] * loud;
    if (!EXACT.has(name)) src.playbackRate.value = 0.96 + Math.random() * 0.08; // (its music keeps time with what is seen)
    src.connect(g).connect(out); src.start(t + after);
  });
}
/** Waves and wind: `set(info, on)` after every change, `stop()` when the board goes. */
export function beach() {
  let playing = null, wish = null;
  const stop = () => { if (!playing) return; const { src, g, ac } = playing; playing = null; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.5); src.stop(ac.currentTime + 2.5); } catch { /* it has stopped */ } };
  return {
    set(info, on) {
      wish = [info, on];
      if (!on || info.sound === false) return stop();
      if (playing) return;
      if (!buffers.has("beach")) return void loading?.then(() => buffers.has("beach") && !playing && wish && this.set(...wish));
      playSound(info, "beach", (ac, t, out) => {
        if (playing) return;
        const src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = buffers.get("beach"); src.loop = true;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(BEACH, t + 4);
        src.connect(g).connect(out); src.start(t);
        playing = { src, g, ac };
      });
    },
    stop() { wish = null; stop(); },
  };
}
