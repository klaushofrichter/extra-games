// Copper Pipes' sound effects (E-089): short recordings made with Higgsfield (assets/sounds/*.mp3), decoded once and
// played through the board kit's playSound, so the table's sound setting and volume apply. A cue whose file has not
// loaded yet (or cannot be decoded) plays a small synthesised stand-in instead, so nothing is ever silent by accident.
import { audio, ping, playSound } from "/shared/board-kit.js";

export const CUES = ["place", "rotate", "flow", "vent", "burst", "seal", "end"];
const buffers = new Map();
let loading = null;

/** Fetch and decode every cue once per page. */
export function loadSounds(assetUrl) {
  loading ??= Promise.all(
    CUES.map(async (name) => {
      try {
        const ac = audio();
        if (!ac) return;
        const data = await (await fetch(assetUrl(`sounds/${name}.mp3`))).arrayBuffer();
        buffers.set(name, await ac.decodeAudioData(data));
      } catch {}
    }),
  );
  return loading;
}

function noise(ac, out, t, dur, { from = 3000, to = 600, gain = 0.25 } = {}) {
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource();
  const bp = ac.createBiquadFilter();
  const g = ac.createGain();
  src.buffer = buf;
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t);
  src.connect(bp).connect(g).connect(out);
  src.start(t);
}

// Stand-ins, synthesised: metal for a clank or a click, filtered noise for steam.
const STAND_IN = {
  place: (ac, t, out) => ping(ac, out, t, { freq: 420, partials: [1, 2.7, 5.1], decay: 0.18, gain: 0.35 }),
  rotate: (ac, t, out) => ping(ac, out, t, { freq: 2400, partials: [1, 1.9], decay: 0.04, gain: 0.2 }),
  flow: (ac, t, out) => noise(ac, out, t, 0.9, { from: 2500, to: 900, gain: 0.18 }),
  vent: (ac, t, out) => ping(ac, out, t, { freq: 1180, partials: [1, 1.5], decay: 0.7, gain: 0.2 }),
  burst: (ac, t, out) => noise(ac, out, t, 0.7, { from: 600, to: 3000, gain: 0.5 }),
  seal: (ac, t, out) => (noise(ac, out, t, 0.8, { from: 1800, to: 500, gain: 0.2 }), ping(ac, out, t + 0.7, { freq: 2600, decay: 0.6 })),
  end: (ac, t, out) => [0, 0.18, 0.36].forEach((d, i) => ping(ac, out, t + d, { freq: [880, 1108, 1320][i], decay: 0.5 })),
};

/** Play a cue on the board, if the table's sound is on. `volume` scales it (0–1). */
export function cue(info, name, { volume = 1, delay = 0 } = {}) {
  playSound(info, name, (ac, t, out) => {
    const buf = buffers.get(name);
    if (!buf) return STAND_IN[name]?.(ac, t + delay, out);
    const src = ac.createBufferSource();
    const g = ac.createGain();
    src.buffer = buf;
    g.gain.value = volume;
    src.connect(g).connect(out);
    src.start(t + delay);
  });
}
