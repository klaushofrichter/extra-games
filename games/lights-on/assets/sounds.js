// Lights On's sounds (E-210), on the board only: a recording per cue in assets/sounds/<cue>.mp3, decoded once and played
// through the board kit's playSound, so the table's sound setting applies; a small synthesised stand-in plays when a file
// can't be loaded. The hum of the city is a loop whose loudness follows the lights; it is off unless the table wants it.
import { audio, ping, playSound } from "/shared/board-kit.js";

/** One table of gains. The files are all about -18 LUFS (scripts/lights-on-sounds.sh); the relay is heard most, so it is soft. */
export const GAINS = {
  relay: 0.35, // a line is laid
  current: 0.3, // the spark along the line
  district: 0.6, // a district is lit
  sparks: 0.35, // a dead end, the faulty transformer
  blown: 0.55, // a blown fuse
  fixed: 0.5, // a new fuse
  blackout: 0.6, // a line is cut
  cheer: 0.6, // the city is lit
  night: 0.7, // dawn comes over a dark city
  card: 0.25, // a card lands, is taken back or thrown away
};
const HUM = 0.16; // with every light on; a dark city is nearly silent
export const CUES = Object.keys(GAINS).filter((k) => k !== "card");
const buffers = new Map();
let loading = null;

export function loadSounds(url) {
  loading ??= Promise.all(
    [...CUES, "hum"].map(async (name) => {
      try {
        const ac = audio(), res = ac && (await fetch(url(`sounds/${name}.mp3`)));
        if (!res?.ok) return;
        const buf = await ac.decodeAudioData(await res.arrayBuffer());
        buffers.set(name, name === "hum" ? seamless(ac, buf) : buf);
      } catch {}
    }),
  );
  return loading;
}

/** A loop without a seam: four seconds, the first of them blended with what follows the last. */
function seamless(ac, buf) {
  const r = buf.sampleRate, skip = Math.round(r * 0.1), n = Math.min(Math.round(r * 4), buf.length - skip - r), src = buf.getChannelData(0);
  if (n < r) return buf;
  const out = ac.createBuffer(1, n, r), d = out.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const k = Math.min(1, i / r);
    d[i] = src[skip + i] * Math.sqrt(k) + (k < 1 ? src[skip + n + i] * Math.sqrt(1 - k) : 0);
  }
  return out;
}

function noise(ac, out, t, dur, from, to, gain) {
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (((i * 7919) % 1000) / 500 - 1) * (1 - i / n);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  f.type = "bandpass";
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.value = gain;
  src.connect(f).connect(g).connect(out);
  src.start(t);
}
const click = (ac, t, out) => ping(ac, out, t, { freq: 1500, decay: 0.05, gain: 0.4 });
const STAND_IN = {
  relay: click,
  current: (ac, t, out) => noise(ac, out, t, 0.5, 600, 4000, 0.4),
  district: (ac, t, out) => [392, 523, 659].forEach((f, i) => ping(ac, out, t + i * 0.08, { freq: f, decay: 0.6, gain: 0.3 })),
  sparks: (ac, t, out) => [0, 0.09, 0.15, 0.3].forEach((d) => noise(ac, out, t + d, 0.05, 5000, 2000, 0.5)),
  blown: (ac, t, out) => noise(ac, out, t, 0.4, 1800, 200, 0.6),
  fixed: (ac, t, out) => (click(ac, t, out), click(ac, t + 0.15, out), ping(ac, out, t + 0.3, { freq: 660, decay: 0.4, gain: 0.3 })),
  blackout: (ac, t, out) => noise(ac, out, t, 1, 900, 60, 0.6),
  cheer: (ac, t, out) => [523, 659, 784, 1047].forEach((f, i) => ping(ac, out, t + i * 0.12, { freq: f, decay: 0.7, gain: 0.3 })),
  night: (ac, t, out) => [988, 784, 659].forEach((f, i) => ping(ac, out, t + i * 0.3, { freq: f, decay: 1, gain: 0.25 })),
  card: (ac, t, out) => noise(ac, out, t, 0.09, 1800, 700, 0.5),
};

/** Play a cue, if the table's sound is on. */
export function cue(info, name, volume = 1) {
  playSound(info, name, (ac, t, out) => {
    const g = ac.createGain(), buf = buffers.get(name);
    g.gain.value = GAINS[name] * volume;
    g.connect(out);
    if (!buf) return STAND_IN[name]?.(ac, t, g);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(t);
    // The two endings have a little tune over the recording, a new fuse a bell.
    if (name === "cheer" || name === "night") STAND_IN[name](ac, t + 0.1, g);
    if (name === "fixed") ping(ac, g, t + 0.85, { freq: 660, decay: 0.5, gain: 0.3 }); // the lamp comes back
  });
}

/** The city's hum: `set(info, share)` with 0 to 1 of the lights on, `stop()` when the board goes. */
export function cityHum() {
  let on = null;
  const stop = () => {
    try {
      on?.src.stop();
    } catch {}
    on = null;
  };
  return {
    set(info, share) {
      if (!info?.prefs?.hum || info.sound === false) return stop();
      const level = HUM * (0.15 + 0.85 * share);
      if (on) return void on.g.gain.setTargetAtTime(level, on.ac.currentTime, 0.8);
      if (!buffers.has("hum")) return void loading?.then(() => buffers.has("hum") && !on && this.set(info, share));
      playSound(info, "hum", (ac, t, out) => {
        const src = ac.createBufferSource(), g = ac.createGain();
        src.buffer = buffers.get("hum");
        src.loop = true;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.setTargetAtTime(level, t, 1);
        src.connect(g).connect(out);
        src.start(t);
        on = { src, g, ac };
      });
    },
    stop,
  };
}
