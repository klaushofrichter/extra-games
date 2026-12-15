// Copper Pipes' sound effects (E-089): short recordings made with Higgsfield (assets/sounds/*.mp3), decoded once and
// played through the board kit's playSound, so the table's sound setting and volume apply. A cue whose file has not
// loaded yet (or cannot be decoded) plays a small synthesised stand-in instead, so nothing is ever silent by accident.
import { audio, ping, playSound } from "/shared/board-kit.js";

export const CUES = ["place", "rotate", "flow", "vent", "burst", "seal", "end", "ping"];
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
  ping: (ac, t, out) => ping(ac, out, t, { freq: 620, partials: [1, 1.19, 2.01, 2.74], decay: 0.9, gain: 0.3 }),
  end: (ac, t, out) => [0, 0.18, 0.36].forEach((d, i) => ping(ac, out, t + d, { freq: [880, 1108, 1320][i], decay: 0.5 })),
};

/** Play a cue on the board, if the table's sound is on. `volume` scales it (0–1). */
export function cue(info, name, { volume = 1, delay = 0 } = {}) {
  playSound(info, name, (ac, t, out) => {
    const buf = buffers.get(name);
    const g = ac.createGain();
    g.gain.value = volume;
    g.connect(out);
    // A stand-in plays at the cue's volume too (E-105).
    if (!buf) return STAND_IN[name]?.(ac, t + delay, g);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.start(t + delay);
  });
}

/**
 * The gauge's rising hiss (E-102, E-105): steam that rises steadily for `ms` to the burst, at most `gain`. The steam
 * recording (flow.mp3, 2.04 s) fades in and out, so the hiss starts in its steady middle and loops only that (0.72 s to
 * 1.68 s): a loop over the whole clip dipped about 10 dB each time it wrapped. Its pitch (0.8 to 1.7 times) and volume
 * ramp up together. A filtered-noise stand-in while the file loads. Returns a function that stops it early.
 */
export const HISS_LOOP = { start: 0.72, end: 1.68 };
export function buildHiss(ac, out, t, secs, gain, buf) {
  const g = ac.createGain();
  g.gain.setValueAtTime(gain * 0.07, t);
  g.gain.exponentialRampToValueAtTime(gain, t + secs);
  let src;
  if (buf) {
    src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = HISS_LOOP.start;
    src.loopEnd = HISS_LOOP.end;
    src.playbackRate.setValueAtTime(0.8, t);
    src.playbackRate.linearRampToValueAtTime(1.7, t + secs);
    src.connect(g);
  } else {
    const n = Math.floor(ac.sampleRate * secs);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    src = ac.createBufferSource();
    src.buffer = b;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(4000, t + secs);
    src.connect(bp);
    bp.connect(g);
  }
  g.connect(out);
  src.start(t, buf ? HISS_LOOP.start : 0);
  src.stop(t + secs + 0.05);
  return { src, g };
}
export function hiss(info, ms, gain = 0.45) {
  let stop = () => {};
  const secs = Math.max(0.2, ms / 1000);
  playSound(info, "hiss", (ac, t, out) => {
    const { src, g } = buildHiss(ac, out, t, secs, gain, buffers.get("flow"));
    stop = () => {
      try {
        g.gain.cancelScheduledValues(ac.currentTime);
        g.gain.setTargetAtTime(0, ac.currentTime, 0.03);
        src.stop(ac.currentTime + 0.12);
      } catch {}
    };
  });
  return () => stop();
}
