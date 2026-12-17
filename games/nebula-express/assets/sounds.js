// Nebula Express's sound effects (E-122), made like Copper Pipes' (E-089, E-105): a recording per cue in
// assets/sounds/<cue>.mp3 when it exists (made with Higgsfield in phase 2), decoded once and played through the board
// kit's playSound, so the table's sound setting and volume apply; until a file is there (or when it cannot be decoded)
// a small synthesised stand-in plays at the cue's gain. The aliens' voices are always synthesised: gibberish blips, a
// pitch and pace per species, the syllables from a number the caller gives (the same on every board and replay).
import { audio, ping, playSound } from "/shared/board-kit.js";
import { ART } from "/games/nebula-express/assets/art.js";

/** One table of gains (design section 8; E-123): the end and the comet loudest, everything in a round well below them.
 * The files are all about -18 LUFS (reveal, recruit and nebula are quieter recordings, -21.5 to -22.8 LUFS, so their
 * gains are a little higher to sit with the rest); measured with ffmpeg ebur128, as Copper Pipes' (E-105). */
export const GAINS = {
  end: 0.7,
  comet: 0.6,
  clash: 0.5,
  festival: 0.45,
  launch: 0.45,
  dock: 0.4,
  build: 0.35,
  reveal: 0.45,
  bell: 0.35,
  toll: 0.3,
  module: 0.3,
  recruit: 0.38,
  voice: 0.3,
  nebula: 0.32,
  round: 0.25,
  flight: 0.2,
  ready: 0.15,
  /** A player points from the phone (E-127): a soft, low hiss. */
  hiss: 0.3,
  /** A Spaceport passenger tapped on the board (E-127): an airport's two-tone announcement chime, not loud. */
  chime: 0.22,
  /** A company's network lights up (E-128: the phone's banner, a plate on the board): a soft rising shimmer. */
  glow: 0.2,
};
export const CUES = Object.keys(GAINS).filter((k) => k !== "voice");
const buffers = new Map();
let loading = null;

export function loadSounds(assetUrl) {
  loading ??= Promise.all(
    CUES.map(async (name) => {
      try {
        const ac = audio();
        if (!ac || !ART.has(`sounds/${name}.mp3`)) return;
        const res = await fetch(assetUrl(`sounds/${name}.mp3`));
        if (!res.ok) return;
        buffers.set(name, await ac.decodeAudioData(await res.arrayBuffer()));
      } catch {}
    }),
  );
  return loading;
}

function noise(ac, out, t, dur, { from = 3000, to = 600, gain = 0.25, q = 1 } = {}) {
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (((i * 7919) % 1000) / 500 - 1) * (1 - i / n);
  const src = ac.createBufferSource();
  const bp = ac.createBiquadFilter();
  const g = ac.createGain();
  src.buffer = buf;
  bp.type = "bandpass";
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  src.connect(bp).connect(g).connect(out);
  src.start(t);
}
function sweep(ac, out, t, dur, from, to, gain = 0.25, type = "sine") {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Synthesised stand-ins: cheerful sci-fi, short. */
const STAND_IN = {
  end: (ac, t, out) => [523, 659, 784, 1047].forEach((f, i) => ping(ac, out, t + i * 0.14, { freq: f, decay: 0.6, gain: 0.35 })),
  comet: (ac, t, out) => (noise(ac, out, t, 0.9, { from: 4000, to: 300, gain: 0.4 }), ping(ac, out, t + 0.6, { freq: 2400, decay: 0.4, gain: 0.15 })),
  clash: (ac, t, out) => (sweep(ac, out, t, 0.25, 220, 90, 0.4, "triangle"), noise(ac, out, t + 0.05, 0.3, { from: 2000, to: 800, gain: 0.15 })),
  festival: (ac, t, out) => (sweep(ac, out, t, 0.35, 440, 660, 0.25, "square"), [0, 0.1, 0.2].forEach((d) => ping(ac, out, t + 0.3 + d, { freq: 1800 + d * 2000, decay: 0.2, gain: 0.15 }))),
  launch: (ac, t, out) => (sweep(ac, out, t, 0.6, 180, 900, 0.25, "sawtooth"), noise(ac, out, t, 0.6, { from: 400, to: 3000, gain: 0.2 })),
  dock: (ac, t, out) => (ping(ac, out, t, { freq: 1047, decay: 0.4, gain: 0.3 }), ping(ac, out, t + 0.14, { freq: 1568, decay: 0.6, gain: 0.3 })),
  build: (ac, t, out) => (sweep(ac, out, t, 0.35, 300, 1200, 0.2, "triangle"), ping(ac, out, t + 0.3, { freq: 880, decay: 0.3, gain: 0.2 })),
  reveal: (ac, t, out) => (noise(ac, out, t, 0.18, { from: 1500, to: 5000, gain: 0.2 }), [523, 659, 784].forEach((f) => ping(ac, out, t + 0.12, { freq: f, decay: 0.5, gain: 0.12 }))),
  bell: (ac, t, out) => ping(ac, out, t, { freq: 660, partials: [1, 2.01, 3.4], decay: 0.9, gain: 0.3 }),
  toll: (ac, t, out) => (ping(ac, out, t, { freq: 2600, decay: 0.12, gain: 0.2 }), ping(ac, out, t + 0.06, { freq: 3400, decay: 0.2, gain: 0.15 })),
  module: (ac, t, out) => ([0, 0.05, 0.1].forEach((d) => ping(ac, out, t + d, { freq: 2200, decay: 0.03, gain: 0.15 })), ping(ac, out, t + 0.2, { freq: 3000, decay: 0.4, gain: 0.15 })),
  recruit: (ac, t, out) => noise(ac, out, t, 0.08, { from: 3000, to: 1500, gain: 0.3, q: 4 }),
  nebula: (ac, t, out) => noise(ac, out, t, 1.2, { from: 800, to: 2500, gain: 0.12, q: 0.5 }),
  round: (ac, t, out) => ping(ac, out, t, { freq: 1320, partials: [1, 1.5], decay: 0.5, gain: 0.15 }),
  flight: (ac, t, out) => sweep(ac, out, t, 0.8, 120, 160, 0.1, "sawtooth"),
  ready: (ac, t, out) => ping(ac, out, t, { freq: 880, decay: 0.1, gain: 0.15 }),
  hiss: (ac, t, out) => noise(ac, out, t, 1.1, { from: 520, to: 140, gain: 0.55, q: 0.7 }),
  glow: (ac, t, out) => [659, 880, 1175].forEach((f, i) => ping(ac, out, t + i * 0.09, { freq: f, partials: [1, 2.5], decay: 0.7, gain: 0.22 })),
  chime: (ac, t, out) => [784, 622].forEach((f, i) => ping(ac, out, t + i * 0.55, { freq: f, partials: [1, 2, 3.01], decay: 1.5, gain: 0.35 })),
};

/** Play a cue on the board, if the table's sound is on. */
export function cue(info, name, { volume = 1, delay = 0 } = {}) {
  const gain = (GAINS[name] ?? 0.3) * volume;
  playSound(info, name, (ac, t, out) => {
    const g = ac.createGain();
    g.gain.value = gain;
    g.connect(out);
    const buf = buffers.get(name);
    if (!buf) return STAND_IN[name]?.(ac, t + delay, g);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(t + delay);
  });
}

/** Each species' voice: base pitch (Hz), syllable length (s), how many voices at once, waveform. */
const VOICE = [
  [180, 0.11, 1, "sine"], [620, 0.05, 1, "square"], [880, 0.09, 1, "sine"], [140, 0.13, 1, "triangle"],
  [200, 0.12, 1, "sawtooth"], [520, 0.1, 1, "sine"], [740, 0.07, 1, "triangle"], [980, 0.06, 1, "square"],
  [300, 0.1, 1, "triangle"], [420, 0.08, 1, "sawtooth"], [700, 0.06, 1, "square"], [1100, 0.07, 1, "sine"],
  [160, 0.09, 1, "square"], [460, 0.12, 1, "sine"], [400, 0.09, 3, "square"], [240, 0.16, 1, "sine"],
];
/** An alien's gibberish line: 3 to 5 syllables, chosen from `n` (deterministic). */
export function voice(info, species, n = 0) {
  const [base, len, voices, type] = VOICE[species % VOICE.length];
  playSound(info, "voice", (ac, t, out) => {
    const g = ac.createGain();
    g.gain.value = GAINS.voice;
    g.connect(out);
    let h = ((n + 1) * 2654435761) >>> 0;
    const count = 3 + (h % 3);
    for (let i = 0; i < count; i++) {
      h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      const f = base * (0.8 + (h % 100) / 125);
      for (let v = 0; v < voices; v++) sweep(ac, g, t + i * len * 1.2, len, f * (1 + v * 0.26), f * (1.3 + v * 0.26) * (i % 2 ? 0.8 : 1.15), 0.3 / voices, type);
    }
  });
}

/** The engine's hum under a flight: the flight recording looped (it is steady from start to end), fading in and out. */
export function hum(info, ms) {
  playSound(info, "flight", (ac, t, out) => {
    const buf = buffers.get("flight");
    const secs = Math.max(0.3, ms / 1000);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(GAINS.flight, t + 0.15);
    g.gain.setValueAtTime(GAINS.flight, t + secs - 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    g.connect(out);
    if (!buf) return STAND_IN.flight(ac, t, g);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(g);
    src.start(t);
    src.stop(t + secs + 0.05);
  });
}

