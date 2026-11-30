// Skat's sound effects (E-062), made with Web Audio when they play: no files, no music. Each takes (ctx, t0, out) as
// board-kit's playSound expects. The helpers are Last Card's (E-023).

function noise(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

function tone(ctx, out, t, freq, dur, { type = "sine", gain = 0.25, to = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Air moving: a card in flight. */
function swish(ctx, out, t, dur = 0.28, gain = 0.35) {
  const n = noise(ctx, dur), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(900, t);
  f.frequency.exponentialRampToValueAtTime(3200, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(out);
  n.start(t);
}

/** A card landing on the pile. */
function snap(ctx, out, t) {
  const n = noise(ctx, 0.06), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = "highpass";
  f.frequency.value = 1800;
  g.gain.setValueAtTime(0.6, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  n.connect(f).connect(g).connect(out);
  n.start(t);
  tone(ctx, out, t, 180, 0.08, { gain: 0.25 });
}

/** A soft knock on the table: a bid or a "yes". */
function knock(ctx, out, t, freq = 330, gain = 0.18) {
  tone(ctx, out, t, freq, 0.12, { type: "triangle", gain });
  const n = noise(ctx, 0.03), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = "lowpass";
  f.frequency.value = 900;
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  n.connect(f).connect(g).connect(out);
  n.start(t);
}

export const SOUNDS = {
  // The cards are dealt: a riffle, then three short slides.
  deal: (ctx, t, out) => {
    for (let i = 0; i < 12; i++) snap(ctx, out, t + i * 0.035 + Math.random() * 0.015);
    for (let i = 0; i < 3; i++) swish(ctx, out, t + 0.55 + i * 0.14, 0.16, 0.18);
  },
  bid: (ctx, t, out) => knock(ctx, out, t, 392),
  pass: (ctx, t, out) => knock(ctx, out, t, 196, 0.14),
  // The declarer's game is announced: a short rising chime, fuller for a Grand.
  declared: (ctx, t, out) => [440, 554, 659].forEach((f, i) => tone(ctx, out, t + i * 0.08, f, 0.4, { type: "triangle", gain: 0.16 })),
  declaredGrand: (ctx, t, out) => [392, 523, 659, 784].forEach((f, i) => tone(ctx, out, t + i * 0.08, f, 0.45, { type: "triangle", gain: 0.18 })),
  throw: (ctx, t, out) => swish(ctx, out, t),
  land: (ctx, t, out) => snap(ctx, out, t),
  // A trick is swept to its winner.
  gather: (ctx, t, out) => (swish(ctx, out, t, 0.32, 0.2), snap(ctx, out, t + 0.3)),
  handWon: (ctx, t, out) => [523, 659, 784, 1047].forEach((f, i) => tone(ctx, out, t + i * 0.1, f, i === 3 ? 0.7 : 0.2, { type: "triangle", gain: 0.2 })),
  handLost: (ctx, t, out) => [392, 349, 311, 262].forEach((f, i) => tone(ctx, out, t + i * 0.13, f, i === 3 ? 0.6 : 0.22, { type: "triangle", gain: 0.17 })),
  passedIn: (ctx, t, out) => (tone(ctx, out, t, 330, 0.25, { type: "sine", gain: 0.15 }), tone(ctx, out, t + 0.22, 247, 0.4, { type: "sine", gain: 0.15 })),
  gameOver: (ctx, t, out) => {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(ctx, out, t + i * 0.12, f, i === 5 ? 1.0 : 0.22, { type: "triangle", gain: 0.2 }));
    tone(ctx, out, t + 0.6, 262, 1.1, { type: "sine", gain: 0.12 });
  },
};
