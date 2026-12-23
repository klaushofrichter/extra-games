// Lights On's sounds (E-210), on the board only: a recording per cue in assets/sounds/<cue>.mp3, decoded once and played
// through the board kit's playSound, so the table's sound setting applies; a small synthesised stand-in plays when a file
// can't be loaded. The hum of the city is a loop whose loudness follows the lights; it is off unless the table wants it.
import { audio, ping, playSound } from "/shared/board-kit.js";
import { COMET, PEARLS, SANTA, SPUTNIK, UFO } from "/games/lights-on/assets/flyers.js";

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
  swoosh: 0.4, // the city fades to the stars and back
  meteor: 0.3, // a shooting star passes
  ufo: 0.165, // hardly ever
  comet: 0.3375, // the most frequent of them
  pearls: 0.225, // a string of satellites
  sputnik: 0.09,
  santa: 0.3, // in December
  tick: 0.3, // the light that draws who begins, from player to player
  drawn: 0.4, // it stops: who begins a round
  card: 0.25, // a card lands, is taken back or thrown away
};
const HUM = 0.16; // with every light on; a dark city is nearly silent
/** Made here, without a recording. */
export const MADE = ["card", "ufo", "comet", "pearls", "sputnik", "santa", "tick", "drawn"];
export const CUES = Object.keys(GAINS).filter((k) => !MADE.includes(k));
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
/** The flying saucer: a wavering tone that swells as it comes and fades as it leaves. */
export function theremin(ac, t, out) {
  const long = UFO.ms / 1000, grow = long * UFO.grow, end = t + long, g = ac.createGain(), soft = ac.createBiquadFilter(), wave = ac.createOscillator(), depth = ac.createGain();
  soft.type = "lowpass";
  soft.frequency.value = 2200;
  wave.frequency.setValueAtTime(5.5, t);
  wave.frequency.linearRampToValueAtTime(9, t + long / 2);
  wave.frequency.linearRampToValueAtTime(5, end);
  depth.gain.value = 38;
  wave.connect(depth);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5, t + grow);
  g.gain.setValueAtTime(0.5, end - grow);
  g.gain.linearRampToValueAtTime(0.0001, end);
  for (const [type, by, level] of [["sine", 1, 0.8], ["triangle", 1.503, 0.18]]) {
    const o = ac.createOscillator(), own = ac.createGain();
    o.type = type;
    for (const [at, f] of [[0, 330], [0.2, 760], [0.35, 610], [0.52, 880], [0.68, 640], [0.82, 780], [1, 300]]) at ? o.frequency.exponentialRampToValueAtTime(f * by, t + at * long) : o.frequency.setValueAtTime(f * by, t);
    depth.connect(o.frequency);
    own.gain.value = level;
    o.connect(own).connect(soft);
    o.start(t);
    o.stop(end);
  }
  soft.connect(g).connect(out);
  wave.start(t);
  wave.stop(end);
}
/** Air that opens and closes again: noise in a band that goes from the first pitch to the second and to the third. */
function breath(ac, t, out, long, [from, over, to], type, level) {
  const end = t + long, n = Math.floor(ac.sampleRate * 2), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  src.loop = true;
  f.type = type;
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(over, t + long * 0.45);
  f.frequency.exponentialRampToValueAtTime(to, end);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(level, t + long * 0.45);
  g.gain.linearRampToValueAtTime(0.0001, end);
  src.connect(f).connect(g).connect(out);
  src.start(t);
  src.stop(end);
}
/** The comet: a breath of air as it passes, with a few high glassy notes sinking in it. */
function passing(ac, t, out) {
  const long = COMET.ms / 1000;
  breath(ac, t, out, long, [500, 1900, 350], "bandpass", 0.9);
  [2637, 2349, 1976, 1760, 1568, 1319, 1175].forEach((freq, i) => ping(ac, out, t + long * (0.16 + i * 0.09), { freq, decay: 1.3, gain: 0.13 }));
}
/** The satellites: a low wind, as long as the string needs to pass. */
const wind = (ac, t, out) => breath(ac, t, out, (PEARLS.ms * 1.5) / 1000, [120, 260, 110], "lowpass", 0.9);
/** Sputnik's signal: a beep, a pause as long, louder as it comes and softer as it leaves. */
function signal(ac, t, out) {
  const long = SPUTNIK.ms / 1000, end = t + long, o = ac.createOscillator(), key = ac.createGain(), g = ac.createGain();
  o.frequency.value = 1000;
  key.gain.setValueAtTime(0, t);
  for (let at = t + 0.3; at + SPUTNIK.beep < end; at += SPUTNIK.beep + SPUTNIK.pause) {
    key.gain.setValueAtTime(0, at);
    key.gain.linearRampToValueAtTime(1, at + 0.012);
    key.gain.setValueAtTime(1, at + SPUTNIK.beep - 0.02);
    key.gain.linearRampToValueAtTime(0, at + SPUTNIK.beep);
  }
  g.gain.setValueAtTime(0.15, t);
  g.gain.linearRampToValueAtTime(1, t + long * 0.4);
  g.gain.setValueAtTime(1, t + long * 0.6);
  g.gain.linearRampToValueAtTime(0.08, end);
  o.connect(key).connect(g).connect(out);
  o.start(t);
  o.stop(end);
}
// The chorus of "Jingle Bells" (James Lord Pierpont, 1857, long in the public domain): notes above C and their beats.
const JINGLE = [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4], [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4]];
/** Santa Claus: the tune on small bells, and sleigh bells shaken on every beat; louder as he comes and softer as he leaves. */
function jingle(ac, t, out) {
  const long = SANTA.ms / 1000, beat = (long - 1.4) / 32, g = ac.createGain(), n = Math.floor(ac.sampleRate * 0.12), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  g.gain.setValueAtTime(0.25, t);
  g.gain.linearRampToValueAtTime(1, t + long * 0.35);
  g.gain.setValueAtTime(1, t + long * 0.7);
  g.gain.linearRampToValueAtTime(0.12, t + long);
  g.connect(out);
  let at = t + 0.4;
  for (const [note, beats] of JINGLE) {
    const freq = 1046.5 * 2 ** (note / 12);
    ping(ac, g, at, { freq, partials: [1, 2, 3.01], decay: 0.35 + 0.3 * Math.min(beats, 2), gain: 0.32 });
    ping(ac, g, at, { freq: freq / 2, partials: [1], decay: 0.3, gain: 0.12 });
    at += beats * beat;
  }
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const high = ac.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 6500;
  high.connect(g);
  for (let i = 0; i < 32; i++) {
    const src = ac.createBufferSource(), own = ac.createGain();
    src.buffer = buf;
    own.gain.value = i % 2 ? 0.16 : 0.3;
    src.connect(own).connect(high);
    src.start(t + 0.4 + i * beat);
  }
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
  swoosh: (ac, t, out) => noise(ac, out, t, 1.8, 300, 1400, 0.3),
  meteor: (ac, t, out) => noise(ac, out, t, 1.2, 700, 120, 0.4),
  ufo: theremin,
  comet: passing,
  pearls: wind,
  sputnik: signal,
  santa: jingle,
  tick: (ac, t, out) => ping(ac, out, t, { freq: 1100, decay: 0.05, gain: 0.3 }),
  drawn: (ac, t, out) => [523, 784].forEach((f, i) => ping(ac, out, t + i * 0.1, { freq: f, decay: 0.7, gain: 0.35 })),
  card: (ac, t, out) => noise(ac, out, t, 0.09, 1800, 700, 0.5),
};

/** Long sounds never pile up: a new one ends the one before it. */
const LONG = new Set(["swoosh", "meteor", "ufo", "comet", "pearls", "sputnik", "santa", "cheer", "night"]);
const playing = new Map();
/** Play a cue, if the table's sound is on. */
export function cue(info, name, volume = 1) {
  playSound(info, name, (ac, t, out) => {
    const g = ac.createGain(), buf = buffers.get(name);
    g.gain.value = GAINS[name] * volume;
    g.connect(out);
    if (LONG.has(name)) {
      playing.get(name)?.gain.setTargetAtTime(0.0001, t, 0.08);
      playing.set(name, g);
    }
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

/** Ends what sounds along with something in the sky. */
export function hush() {
  for (const name of ["meteor", "ufo", "comet", "pearls", "sputnik", "santa"]) playing.get(name)?.gain.setTargetAtTime(0.0001, audio()?.currentTime ?? 0, 0.15);
}

/** The city's hum: `set(info, share)` with 0 to 1 of the lights on, `stop()` when the board goes. */
export function cityHum() {
  let on = null, wish = null; // what plays, and what was last asked for: the sounds may load after that has changed
  const stop = () => {
    wish = null;
    try {
      on?.src.stop();
    } catch {}
    on = null;
  };
  return {
    set(info, share) {
      if (!info?.prefs?.hum || info.sound === false) return stop();
      const first = !wish;
      wish = [info, share];
      const level = HUM * (0.15 + 0.85 * share);
      if (on) return void on.g.gain.setTargetAtTime(level, on.ac.currentTime, 0.8);
      if (!buffers.has("hum")) return void (first && loading?.then(() => buffers.has("hum") && !on && wish && this.set(...wish)));
      playSound(info, "hum", (ac, t, out) => {
        if (on || !wish) return;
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
