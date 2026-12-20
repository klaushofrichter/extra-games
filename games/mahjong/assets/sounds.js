// Mahjong's sound effects (E-170, E-171, docs/mahjong-plan.md section 10), made like Nebula Express's (E-122): a recording per
// cue in assets/sounds/<cue>.mp3 when FILES lists it, decoded once and played through the board kit's playSound (so
// the table's sound setting and volume apply); until a file is there, or when it cannot be decoded, a small Web Audio
// stand-in plays at the cue's gain. The claim window's tick is always Web Audio.
import { audio, ping, playSound } from "/shared/board-kit.js";

/** One table of gains: the win and the solved board loudest, the tiles' small sounds well below them. */
export const GAINS = {
  select: 0.3,
  setdown: 0.45,
  draw: 0.35,
  meld: 0.45,
  kong: 0.5,
  flower: 0.35,
  wash: 0.4,
  tick: 0.12,
  match: 0.45,
  blocked: 0.3,
  hint: 0.3,
  undo: 0.3,
  win: 0.6,
  drawgame: 0.45,
  solved: 0.6,
  // Peek (E-188): subtle, below the tiles' own sounds.
  thunder: 0.22,
  settle: 0.3,
  // The deal (E-194): a soft clack per block, below a tile set down.
  deal: 0.28,
};
export const CUES = Object.keys(GAINS);
/** The recordings present in assets/sounds/ (the tick has none). */
export const FILES = new Set(["select", "setdown", "draw", "meld", "kong", "flower", "wash", "match", "blocked", "hint", "undo", "win", "drawgame", "solved"]);

const buffers = new Map();
let loading = null;
export function loadSounds(assetUrl) {
  loading ??= Promise.all(
    [...FILES].map(async (name) => {
      try {
        const ac = audio();
        if (!ac) return;
        const res = await fetch(assetUrl(`sounds/${name}.mp3`));
        if (!res.ok) return;
        buffers.set(name, await ac.decodeAudioData(await res.arrayBuffer()));
      } catch {}
    }),
  );
  return loading;
}

/** A burst of filtered noise: the click and knock of tiles. */
function noise(ac, out, t, dur, { from = 3000, to = 600, gain = 0.25, q = 1 } = {}) {
  const n = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  // (a fixed pattern, so every board sounds the same)
  for (let i = 0; i < n; i++) d[i] = (((i * 7919) % 1000) / 500 - 1) * (1 - i / n) ** 2;
  const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  bp.type = "bandpass";
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  src.connect(bp).connect(g).connect(out);
  src.start(t);
}
/** A tile set down on wood: a short bright click over a low knock. */
function knock(ac, out, t, k = 1) {
  noise(ac, out, t, 0.035, { from: 3800 * k, to: 2400 * k, gain: 0.7, q: 2.5 });
  ping(ac, out, t, { freq: 240 * k, partials: [1, 2.3], decay: 0.09, gain: 0.35 });
}
/** A gong: low partials ringing long, struck softly. */
function gong(ac, out, t, freq, decay) {
  ping(ac, out, t, { freq, partials: [1, 1.48, 2.02, 2.74, 3.9], decay, gain: 0.5 });
  noise(ac, out, t, 0.08, { from: 900, to: 300, gain: 0.2, q: 0.7 });
}
/** Distant thunder (E-188): low, filtered noise rolling in and dying away, with a faint second roll. */
function rumble(ac, out, t, dur = 1.6) {
  const n = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  // (a fixed sequence, so every board sounds the same; smoothed into a rumble)
  let x = 12345, y = 0;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    y = y * 0.97 + ((x / 4294967296) * 2 - 1) * 0.03;
    const p = i / n;
    const env = Math.min(1, p / 0.12) * (1 - p) ** 1.6 * (1 + 0.5 * Math.exp(-(((p - 0.45) / 0.08) ** 2)));
    d[i] = y * 9 * env;
  }
  const src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf;
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(220, t);
  lp.frequency.exponentialRampToValueAtTime(90, t + dur);
  g.gain.setValueAtTime(0.9, t);
  src.connect(lp).connect(g).connect(out);
  src.start(t);
}
const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];

const STAND_IN = {
  select: (ac, t, out) => (noise(ac, out, t, 0.025, { from: 5200, to: 4200, gain: 0.6, q: 3 }), ping(ac, out, t, { freq: 1900, partials: [1], decay: 0.04, gain: 0.15 })),
  setdown: (ac, t, out) => knock(ac, out, t),
  draw: (ac, t, out) => (noise(ac, out, t, 0.16, { from: 1800, to: 900, gain: 0.35, q: 1.2 }), knock(ac, out, t + 0.15, 1.15)),
  meld: (ac, t, out) => [0, 0.07, 0.14].forEach((d, i) => knock(ac, out, t + d, 1 + i * 0.06)),
  kong: (ac, t, out) => [0, 0.065, 0.13, 0.2].forEach((d, i) => knock(ac, out, t + d, 0.95 + i * 0.06)),
  flower: (ac, t, out) => [2093, 2637].forEach((f, i) => ping(ac, out, t + i * 0.08, { freq: f, partials: [1, 2.01], decay: 0.8, gain: 0.25 })),
  // Shuffling tiles: many small clicks over a second and a half, thicker in the middle.
  wash: (ac, t, out) => {
    for (let i = 0; i < 46; i++) {
      const d = (i / 46) * 1.5 + ((i * 37) % 7) * 0.006;
      const loud = 0.4 + 0.6 * Math.sin((Math.PI * d) / 1.5);
      noise(ac, out, t + d, 0.02, { from: 2600 + ((i * 131) % 5) * 500, to: 1800, gain: 0.45 * loud, q: 2 });
    }
  },
  tick: (ac, t, out) => ping(ac, out, t, { freq: 2400, partials: [1, 1.9], decay: 0.04, gain: 0.3 }),
  match: (ac, t, out) => (knock(ac, out, t, 1.1), knock(ac, out, t + 0.06, 1.2), ping(ac, out, t + 0.1, { freq: 1760, partials: [1, 2.01], decay: 0.5, gain: 0.2 })),
  blocked: (ac, t, out) => (noise(ac, out, t, 0.05, { from: 700, to: 400, gain: 0.5, q: 1.5 }), ping(ac, out, t, { freq: 150, partials: [1, 1.5], decay: 0.08, gain: 0.3 })),
  hint: (ac, t, out) => [2093, 2349, 2637, 3136].forEach((f, i) => ping(ac, out, t + i * 0.09 + (i % 2) * 0.02, { freq: f, partials: [1, 2.76], decay: 0.9, gain: 0.12 })),
  undo: (ac, t, out) => noise(ac, out, t, 0.35, { from: 3500, to: 500, gain: 0.4, q: 0.9 }),
  win: (ac, t, out) => (gong(ac, out, t, 98, 3.2), [0, 2, 4, 5, 7, 8].forEach((n, i) => ping(ac, out, t + 0.35 + i * 0.11, { freq: PENTA[n], partials: [1, 2], decay: 0.8, gain: 0.22 }))),
  drawgame: (ac, t, out) => gong(ac, out, t, 82, 2.4),
  thunder: (ac, t, out) => rumble(ac, out, t),
  // The tile back in its place: a soft, low wooden knock and a tiny second tap as it settles.
  settle: (ac, t, out) => (knock(ac, out, t, 0.75), noise(ac, out, t + 0.05, 0.02, { from: 2000, to: 1500, gain: 0.25, q: 2 })),
  // A block of the deal (E-194): two tiles knocking together as they leave the wall, soft.
  deal: (ac, t, out) => (knock(ac, out, t, 1.25), knock(ac, out, t + 0.045, 1.35)),
  solved: (ac, t, out) => (gong(ac, out, t, 110, 3), [0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8].forEach((n, i) => ping(ac, out, t + 0.25 + i * 0.1, { freq: PENTA[n], partials: [1, 2.01], decay: i > 8 ? 1.6 : 0.7, gain: 0.2 }))),
};

/** Play a cue on the board, if the table's sound is on. */
export function cue(info, name, { volume = 1, delay = 0 } = {}) {
  const gain = (GAINS[name] ?? 0.3) * volume;
  playSound(info, `mj-${name}`, (ac, t, out) => {
    const g = ac.createGain();
    g.gain.value = gain;
    g.connect(out);
    const buf = buffers.get(name);
    if (!buf || name === "tick") return STAND_IN[name]?.(ac, t + delay, g);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(t + delay);
  });
}
