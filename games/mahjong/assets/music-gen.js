// The solo game's background music (E-189), made on the board with Web Audio while it plays: no recordings, never a
// loop. A port of the sample study's offline synthesizer (gen.py): every pluck, bell, bird call and bubble is a fresh
// event drawn from a seeded mulberry32 generator, so one seed always gives the same piece and the next deal another.
//
// Four styles: Forest (wind through four wandering bands, leaves in the gusts, three to five resident birds that
// answer each other), Water (a rushing bed and some forty bubbles a second, van den Doel's model), Zither (guzheng
// phrases in a pentatonic mode, Karplus–Strong strings with press-bends, glissandi and long rests, the key moving a
// fifth every couple of minutes) and Bells (wind chimes struck in gusts, now and then a low singing bowl).
//
// How it stays light: the beds are a few looped noise buffers (made once per page) through native filters whose
// gains wander; each musical event is rendered once in plain JS into a small stereo buffer (its pan baked in) and
// played by one buffer source; the bubbles of each scheduling step share one buffer. One convolver for the reverb.
//
// This module has no imports, so the tests and the offline captures use it as it is; assets/music.js plays it.

export const STYLES = [
  { id: "forest", name: "Forest", text: "Birds, wind and leaves." },
  { id: "water", name: "Water", text: "A flowing stream." },
  { id: "guzheng", name: "Zither", text: "A guzheng playing slow phrases in a five-note scale." },
  { id: "bells", name: "Bells", text: "Wind chimes, and now and then a singing bowl." },
];
export const RANDOM = "random";
/** The choices, Random last (engine/music.ts's MUSIC_STYLES: a test keeps the two the same). The phone offers the
 *  four styles, the board's gear Random too (E-191). */
export const MUSIC_CHOICES = [...STYLES.map((s) => s.id), RANDOM];
export const CHOICE_NAMES = { ...Object.fromEntries(STYLES.map((s) => [s.id, s.name])), [RANDOM]: "Random" };
export const MAX_VOLUME = 5;
export const DEFAULT_MUSIC = { style: RANDOM, volume: 0 };
/** Random plays one style a deal, and another after this many seconds (the rules' timer moves it on, E-191). */
export const RANDOM_EVERY = 8 * 60;

/** The table's music choice, or null when it is none (an old or broken entry). */
export function validMusic(x) {
  if (!x || typeof x !== "object") return null;
  if (!MUSIC_CHOICES.includes(x.style)) return null;
  if (!Number.isInteger(x.volume) || x.volume < 0 || x.volume > MAX_VOLUME) return null;
  return { style: x.style, volume: x.volume };
}

/**
 * What the phone sends at the start of a game (E-189, "saved for the board"): the choice the table kept, when
 * this game has none yet and the kept one is not the default. Null: nothing to send.
 */
export function restorePayload(viewMusic, stored) {
  if (viewMusic) return null;
  const m = validMusic(stored);
  if (!m || (m.style === DEFAULT_MUSIC.style && m.volume === DEFAULT_MUSIC.volume)) return null;
  return m;
}

/** The output gain of a volume step: 0 is silent, 5 is full, about 4.5 dB between steps. */
export const VOLUME_DB = [-Infinity, -18, -13.5, -9, -4.5, 0];
export const volumeGain = (v) => (v > 0 ? 10 ** (VOLUME_DB[Math.min(MAX_VOLUME, v)] / 20) : 0);

/** FNV-1a, 32 bits. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** The style to play for a choice: Random draws one from the deal number, and another every RANDOM_EVERY seconds. */
export function pickStyle(choice, deal, period = 0) {
  if (choice !== RANDOM) return STYLES.some((s) => s.id === choice) ? choice : STYLES[0].id;
  let k = hash(`music|${deal}`) % STYLES.length;
  for (let p = 1; p <= period; p++) k = (k + 1 + (hash(`music|${deal}|${p}`) % (STYLES.length - 1))) % STYLES.length;
  return STYLES[k].id;
}

/** The seed of a piece: the style, the deal and Random's period. */
export const seedOf = (style, deal, period = 0) => hash(`${style}|${deal}|${period}`) || 1;

/** mulberry32 (the sample study's generator, line for line), with a few helpers. */
export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.uni = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (xs, w) => {
    if (!w) return xs[Math.floor(r() * xs.length)];
    let x = r() * w.reduce((s, v) => s + v, 0);
    for (let i = 0; i < xs.length; i++) if ((x -= w[i]) <= 0) return xs[i];
    return xs[xs.length - 1];
  };
  r.exp = (mean) => -Math.log(1 - r() + 1e-9) * mean;
  return r;
}

/**
 * A slowly wandering control: random values every `period` seconds, joined by straight lines. `smooth` keeps the points
 * nearer the middle of the range (the share of it they may stray). gen.py smooths its curves with a time constant of
 * minutes, so they drift rather than swing: the periods and shares below are chosen to sound the same.
 */
export function wander(r, period, lo, hi, smooth = 1) {
  const pts = [], mid = (lo + hi) / 2;
  const value = (k) => {
    while (pts.length <= k) pts.push(mid + (r.uni(lo, hi) - mid) * smooth);
    return pts[k];
  };
  return {
    period,
    value,
    at(t) {
      const x = Math.max(0, t) / period, k = Math.floor(x);
      return value(k) + (value(k + 1) - value(k)) * (x - k);
    },
  };
}

// ---------------------------------------------------------------- small DSP helpers (plain JS)

/** A Butterworth first-order low-pass in place. */
function lowpass1(x, fc, sr) {
  const K = Math.tan((Math.PI * Math.min(fc, sr * 0.45)) / sr), b0 = K / (1 + K), a1 = (K - 1) / (K + 1);
  let px = 0, py = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * (x[i] + px) - a1 * py;
    px = x[i];
    x[i] = py = y;
  }
  return x;
}

/** A second-order (Q 1/√2) low-pass in place, forward and optionally backward (no phase shift). */
function lowpass2(x, fc, sr, both = false) {
  const w = (2 * Math.PI * fc) / sr, al = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w), a0 = 1 + al;
  const b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
  const pass = (from, to, step) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = from; i !== to; i += step) {
      const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
      x2 = x1, x1 = x[i], y2 = y1, y1 = y;
      x[i] = y;
    }
  };
  pass(0, x.length, 1);
  if (both) pass(x.length - 1, -1, -1);
  return x;
}

function gauss(r) {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}

/** A stereo buffer of a mono sound placed with an equal-power pan (−1 to 1), scaled by `gain`. */
function panned(ac, mono, pan, gain = 1) {
  const buf = ac.createBuffer(2, mono.length, ac.sampleRate);
  const a = ((pan + 1) * Math.PI) / 4, gl = Math.cos(a) * gain, gr = Math.sin(a) * gain;
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < mono.length; i++) (L[i] = mono[i] * gl), (R[i] = mono[i] * gr);
  return buf;
}

// ---------------------------------------------------------------- what every voice shares (made once per context)

const shared = new WeakMap();
const NOISE_SECONDS = 11;
/** White and pink noise (independent stereo channels), the reverb's impulse response and the leaves' flutter. */
function common(ac) {
  let c = shared.get(ac);
  if (c) return c;
  const sr = ac.sampleRate, n = Math.floor(NOISE_SECONDS * sr), r = rng(20261220);
  const white = ac.createBuffer(2, n, sr), pink = ac.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const w = white.getChannelData(ch), p = pink.getChannelData(ch);
    // Paul Kellet's economy pink filter, as gen.py
    let x1 = 0, x2 = 0, x3 = 0, y1 = 0, y2 = 0, y3 = 0;
    for (let i = 0; i < n; i++) {
      const x = gauss(r);
      w[i] = x;
      const y = 0.049922035 * x - 0.095993537 * x1 + 0.050612699 * x2 - 0.004408786 * x3 + 2.494956002 * y1 - 2.017265875 * y2 + 0.5221894 * y3;
      x3 = x2, x2 = x1, x1 = x, y3 = y2, y2 = y1, y1 = y;
      p[i] = y;
    }
    // a soft seam where the loop joins
    const m = Math.floor(0.05 * sr);
    for (let i = 0; i < m; i++) {
      const k = i / m;
      w[i] = w[i] * k + w[n - m + i] * (1 - k);
      p[i] = p[i] * k + p[n - m + i] * (1 - k);
    }
  }
  // The reverb (gen.py's reverb_ir, 3.8 s, damped at 3.5 kHz, 20 ms before it starts), each channel of unit energy.
  const irLen = Math.floor(3.8 * sr), ir = ac.createBuffer(2, irLen, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < irLen; i++) d[i] = gauss(r) * Math.exp((-6.9 * i) / irLen);
    lowpass2(d, 3500, sr);
    d.fill(0, 0, Math.floor(0.02 * sr));
    let e = 0;
    for (let i = 0; i < irLen; i++) e += d[i] * d[i];
    const k = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < irLen; i++) d[i] *= k;
  }
  // The leaves' flutter (gen.py: about 25 random steps a second, cubed, smoothed below 18 Hz), at a control rate.
  const fr = 3000, fn = 23 * fr, flutter = ac.createBuffer(1, fn, fr), f = flutter.getChannelData(0);
  let a = r() ** 3, b = r() ** 3;
  for (let i = 0, k = 0; i < fn; i++) {
    const x = (i * 25) / fr;
    if (Math.floor(x) > k) (k = Math.floor(x)), (a = b), (b = r() ** 3);
    f[i] = a + (b - a) * (x - k);
  }
  lowpass2(f, 18, fr, true);
  for (let i = 0; i < fn; i++) f[i] = Math.max(0, f[i]);
  c = { white, pink, ir, flutter };
  shared.set(ac, c);
  return c;
}

// ---------------------------------------------------------------- the instruments (rendered in JS, once per event)

/**
 * A Karplus–Strong string (gen.py's ks_pluck), tuned exactly by resampling. `bright`: the share of high harmonics in
 * the excitation; `bend`: semitones of a guzheng press after the attack. The string body's low-pass is the voice's.
 */
export function ksPluck(r, sr, freq, dur, bright = 0.5, bend = 0, decay = 0.996) {
  const N = Math.max(8, Math.floor(sr / freq));
  const n = Math.floor(dur * sr) + N + 2;
  const y = new Float32Array(n);
  for (let i = 0; i < N; i++) y[i] = r() * 2 - 1;
  lowpass1(y.subarray(0, N), 1500 + 7000 * bright, sr);
  let mean = 0;
  for (let i = 0; i < N; i++) mean += y[i];
  mean /= N;
  for (let i = 0; i < N; i++) y[i] -= mean;
  for (let k = N; k < n; k++) y[k] = decay * 0.5 * (y[k - N] + (k > N ? y[k - N - 1] : 0));
  const L = Math.floor(dur * sr), out = new Float32Array(L), ratio = sr / N / freq;
  const att = Math.floor(0.003 * sr), rel = Math.floor(0.4 * sr);
  let pos = 0;
  for (let i = 0; i < L; i++) {
    const i0 = Math.floor(pos), fr = pos - i0;
    let v = i0 + 1 < n ? y[i0] + (y[i0 + 1] - y[i0]) * fr : 0;
    if (i < att) v *= i / att;
    if (i >= L - rel) v *= ((L - i) / rel) ** 2;
    out[i] = v;
    let step = 1 / ratio;
    if (bend) {
      const t = i / sr;
      const b = Math.min(1, Math.max(0, (t - 0.25) / 0.35)) * bend - Math.min(1, Math.max(0, (t - 1.2) / 1.0)) * bend * 0.4;
      step *= 2 ** (b / 12);
    }
    pos += step;
  }
  return out;
}

const CHIME = [[1.0, 1.0, 1.0], [2.756, 0.45, 1.6], [5.404, 0.22, 2.6], [8.933, 0.08, 4.0]];
const BOWL = [[1.0, 1.0, 1.0], [2.71, 0.35, 1.8], [5.15, 0.12, 3.0], [8.0, 0.04, 5.0]];
/** Struck metal (gen.py's bell): inharmonic partials, each with its own decay and a slow beat. */
export function bell(r, sr, freq, dur, kind = "chime") {
  const n = Math.floor(dur * sr), out = new Float32Array(n), tau = dur / 5.5;
  for (const [ratio, amp, dk] of kind === "chime" ? CHIME : BOWL) {
    const f = freq * ratio;
    if (f > 9000) continue;
    const fb = r.uni(0.3, 1.2), pb = r.uni(0, 6.28), p0 = r.uni(0, 6.28);
    // sines by rotation: two multiplications a sample
    let c = Math.cos(p0), s = Math.sin(p0), cb = Math.cos(pb), sb = Math.sin(pb), env = amp;
    const cw = Math.cos((2 * Math.PI * f) / sr), sw = Math.sin((2 * Math.PI * f) / sr);
    const cbw = Math.cos((2 * Math.PI * fb) / sr), sbw = Math.sin((2 * Math.PI * fb) / sr), k = Math.exp(-dk / tau / sr);
    for (let i = 0; i < n; i++) {
      out[i] += env * (1 + 0.25 * sb) * s;
      const c2 = c * cw - s * sw;
      s = s * cw + c * sw, c = c2;
      const cb2 = cb * cbw - sb * sbw;
      sb = sb * cbw + cb * sbw, cb = cb2;
      env *= k;
    }
  }
  const att = Math.floor(0.004 * sr), rel = Math.floor(0.3 * sr);
  for (let i = 0; i < att; i++) out[i] *= i / att;
  for (let i = 0; i < rel && i < n; i++) out[n - 1 - i] *= i / rel;
  return out;
}

/** A bird call (gen.py's bird): frequency-swept sine syllables with a little vibrato and harmonic, filtered by distance. */
export function birdCall(r, sr, species, dist) {
  const syll = [];
  if (species === "warbler") {
    const n = Math.floor(r.uni(5, 11)), f0 = r.uni(3800, 5200);
    for (let i = 0; i < n; i++) {
      const fa = f0 * (1 - 0.02 * i);
      syll.push([i * r.uni(0.07, 0.09), 0.05, fa, fa - r.uni(600, 1100)]);
    }
  } else if (species === "whistler") {
    const n = Math.floor(r.uni(2, 4)), f0 = r.uni(2200, 3200);
    let tt = 0;
    for (let i = 0; i < n; i++) {
      const d = r.uni(0.25, 0.45), f1 = f0 * r.pick([1.0, 1.12, 0.89, 1.25]);
      syll.push([tt, d, f1, f1 * r.uni(0.95, 1.08)]);
      tt += d + r.uni(0.12, 0.3);
    }
  } else {
    const n = Math.floor(r.uni(2, 5)), f0 = r.uni(3000, 4200);
    for (let i = 0; i < n; i++) syll.push([i * r.uni(0.14, 0.22), r.uni(0.03, 0.06), f0, f0 + r.uni(800, 1800)]);
  }
  const total = Math.max(...syll.map((s) => s[0] + s[1])) + 0.05;
  const out = new Float32Array(Math.floor(total * sr));
  for (const [st, d, fa, fb] of syll) {
    const m = Math.floor(d * sr), at = Math.floor(st * sr), fv = r.uni(20, 40);
    let ph = 0;
    for (let i = 0; i < m && at + i < out.length; i++) {
      const t = i / sr;
      ph += (2 * Math.PI * (fa + ((fb - fa) * t) / d) * (1 + 0.01 * Math.sin(2 * Math.PI * fv * t))) / sr;
      out[at + i] += Math.sin((Math.PI * t) / d) ** 1.5 * (Math.sin(ph) + 0.04 * Math.sin(2 * ph));
    }
  }
  lowpass1(out, 2500 + 6000 * (1 - dist * 0.6), sr);
  const g = 0.45 - 0.3 * dist;
  for (let i = 0; i < out.length; i++) out[i] *= g;
  return out;
}

// ---------------------------------------------------------------- the event streams (gen.py's layers, endless)

const PENTA = [0, 2, 4, 7, 9];
const mod12 = (x) => ((x % 12) + 12) % 12;
const scaleNotes = (tonic, lo = 50, hi = 86) => {
  const out = [];
  for (let m = lo; m <= hi; m++) if (PENTA.includes(mod12(m - tonic))) out.push(m);
  return out;
};
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

/** Guzheng phrases (gen.py's guzheng_layer): walks, arpeggios and glissandi over the gong mode, long rests between. */
export function* guzhengEvents(r, density = 1) {
  let tonic = r.pick([62, 67, 60]), notes = scaleNotes(tonic);
  const centre = Math.floor(notes.length / 2) + 2;
  let idx = centre, t = r.uni(1.5, 4), nextMod = r.uni(90, 150);
  const pluck = (at, m, dur, bright, gain, pan, bend = 0, decay = 0.996) => ({ t: at, kind: "pluck", freq: mtof(m), dur, bright, gain, pan, bend, decay });
  for (;;) {
    if (t > nextMod) {
      tonic += r.pick([7, -7, 5, -5]);
      while (tonic > 67) tonic -= 12;
      while (tonic < 57) tonic += 12;
      notes = scaleNotes(tonic);
      idx = Math.min(Math.max(idx, 3), notes.length - 4);
      nextMod = t + r.uni(90, 150);
    }
    const kind = r.pick(["walk", "gliss", "arp"], [6, 1, 2]);
    if (kind === "gliss") {
      const n = Math.floor(r.uni(5, 10)), start = Math.max(0, idx - n);
      for (let j = 0; j < n; j++) yield pluck(t + j * r.uni(0.045, 0.07), notes[start + j], 2.5, 0.35, 0.18 + 0.02 * j, -0.4 + (0.8 * j) / n, 0, 0.997);
      t += n * 0.06 + 0.4;
      idx = start + n - 1;
      yield pluck(t, notes[idx], 5.0, 0.5, 0.5, r.uni(-0.3, 0.3), r.pick([0, 0, 1, 2]));
      t += r.uni(1.8, 3);
    } else {
      const n = Math.floor(r.uni(3, 8));
      let dur = 1;
      for (let j = 0; j < n; j++) {
        const step = kind === "walk" ? r.pick([-2, -1, -1, 0, 1, 1, 2, 3, -3], [1, 4, 4, 0.5, 4, 4, 1, 0.4, 0.4]) : 2;
        idx = Math.min(Math.max(idx + step, 2), notes.length - 3);
        if (idx > centre + 5 && r() < 0.4) idx -= 2;
        if (idx < centre - 4 && r() < 0.4) idx += 2;
        dur = r.pick([0.5, 0.75, 1.0, 1.5, 2.0], [2, 3, 3, 2, 1]) / density ** 0.3;
        const last = j === n - 1;
        const bend = dur >= 1.0 || last ? r.pick([0, 0, 0, 1, 2]) : 0;
        const vel = r.uni(0.35, 0.6) * (j % 2 ? 0.75 : 1.0);
        yield pluck(t, notes[idx], last ? 4.5 : 3.5, r.uni(0.3, 0.6), vel, r.uni(-0.35, 0.35), bend);
        // a grace note from the string below, now and then
        if (r() < 0.12 && idx > 0) yield pluck(t - 0.08, notes[idx - 1], 1.0, 0.3, vel * 0.4, 0);
        t += dur;
      }
      // a low root or fifth under the phrase's end (the left hand)
      if (r() < 0.5) {
        const root = notes.filter((m) => m < notes[centre] - 9 && [0, 7].includes(mod12(m - tonic)));
        if (root.length) yield pluck(t - dur, r.pick(root), 6, 0.25, 0.45, -0.2, 0, 0.998);
      }
      t += r.uni(1.5, 3);
    }
    const rest = [r.uni(3, 7), r.uni(7, 14), r.uni(14, 24)];
    t += r.pick(rest, [5, 3, 1]) / density;
  }
}

/** Wind chimes (gen.py's bells_layer): clusters in gusts, single strikes or silence otherwise, a singing bowl rarely. */
export function* bellsEvents(r, wind) {
  const tonic = r.pick([74, 79, 72]), notes = scaleNotes(tonic, 72, 98);
  const picked = Array.from({ length: 5 }, () => r.pick(notes));
  const chimes = [...new Set([...picked, notes[0], notes[2], notes[4]])].sort((a, b) => a - b);
  const pans = new Map(chimes.map((m) => [m, r.uni(-0.7, 0.7)]));
  let t = r.uni(1, 3), bowlT = r.uni(20, 50);
  for (;;) {
    const k = wind.at(t);
    if (k > 0.55) {
      const n = Math.floor(r.uni(2, 2 + 5 * k));
      for (let j = 0; j < n; j++) {
        const m = r.pick(chimes);
        yield { t: t + j * r.uni(0.12, 0.6), kind: "chime", freq: mtof(m), dur: r.uni(4, 7), gain: r.uni(0.07, 0.12) * (0.7 + 0.3 * k), pan: pans.get(m) };
      }
      t += n * 0.4 + r.uni(3, 9);
    } else {
      if (r() < 0.6) {
        const m = r.pick(chimes);
        yield { t, kind: "chime", freq: mtof(m), dur: r.uni(5, 8), gain: r.uni(0.05, 0.12), pan: pans.get(m) };
      }
      t += r.uni(4, 12);
    }
    if (t > bowlT) {
      const m = tonic - 24 + r.pick([0, 7]);
      yield { t: bowlT, kind: "bowl", freq: mtof(m), dur: r.uni(10, 14), gain: 0.12, pan: r.uni(-0.2, 0.2) };
      bowlT = t + r.uni(45, 90);
    }
  }
}

/** Birds (gen.py's birds_layer): a few residents, each with its species, place and habit; repeats, then quiet. */
export function* birdEvents(r, activity, perMinute = 6) {
  const residents = Array.from({ length: Math.floor(r.uni(3, 5)) }, () => ({
    species: r.pick(["warbler", "whistler", "chirper"]), pan: r.uni(-0.85, 0.85), dist: r.uni(0.3, 1.0), active: r.uni(0.3, 1.0),
  }));
  let t = r.uni(2, 6);
  for (;;) {
    const b = r.pick(residents, residents.map((x) => x.active));
    yield { t, kind: "bird", species: b.species, dist: b.dist, pan: b.pan };
    if (r() < 0.35) t += r.uni(0.8, 2.5);
    else t += r.exp(60 / (perMinute * activity.at(t)));
  }
}

/** Bubbles (gen.py's water): rising, decaying sine blips, many small and few big, at a rate that follows the flow. */
export function* bubbleEvents(r, flow, perSecond = 40) {
  let t = 0;
  for (;;) {
    t += r.exp(1 / (perSecond * flow.at(t)));
    const x = r() ** 2;
    yield { t, f0: 600 + 2600 * (1 - x), d: 0.02 + 0.07 * x, rise: r.uni(0.4, 1.0), amp: r.uni(0.15, 0.6) * (0.5 + 0.8 * x), pan: r.uni(-0.8, 0.8) };
  }
}

/** Events of a stream in time order, up to a time: later-placed ones (a grace note, a bowl) may come a little early. */
function queue(gen, slack) {
  const pending = [];
  let last = -Infinity;
  return (until) => {
    while (last < until + slack) {
      const e = gen.next().value;
      last = Math.max(last, e.t);
      pending.push(e);
    }
    pending.sort((a, b) => a.t - b.t);
    let k = 0;
    while (k < pending.length && pending[k].t < until) k++;
    return pending.splice(0, k);
  };
}

// ---------------------------------------------------------------- a voice: one style playing

/**
 * The trim of each style (E-189): at the full volume every style measures about −31 LUFS (three deals of 60 s each,
 * offline in Chromium), its true peak below −12 dBFS, under the tile sounds' peaks of −19 to −13 dBFS.
 */
export const TRIM = { forest: 0.468, water: 0.13, guzheng: 0.35, bells: 0.324 };

/**
 * Starts a style at `t0` (the context's time) into `dest`, fading in over `fadeIn` seconds. Call `advance(until)` now
 * and then (every quarter second, two seconds ahead): it schedules what plays until then. `stop(fade)` fades it out
 * and frees everything. `stats()` counts the nodes and the events.
 */
export function makeVoice(ac, style, seed, dest, { t0 = ac.currentTime, fadeIn = 4 } = {}) {
  const c = common(ac), sr = ac.sampleRate, master = rng(seed);
  // each part draws from a stream of its own, so the parts never depend on when they are scheduled
  const sub = () => rng(Math.floor(master() * 4294967296) || 1);
  const nodes = [], sources = new Set(), params = [];
  let events = 0, stopped = false;
  const node = (n) => (nodes.push(n), n);
  const gain = (v = 1) => {
    const g = node(ac.createGain());
    g.gain.setValueAtTime(v, t0);
    return g;
  };
  const filter = (type, f, q = Math.SQRT1_2) => {
    const b = node(ac.createBiquadFilter());
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const chain = (...xs) => (xs.reduce((a, b) => (a.connect(b), b)), xs[xs.length - 1]);

  const out = node(ac.createGain());
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(TRIM[style] ?? 1, t0 + Math.max(0.05, fadeIn));
  // gen.py's last step: a gentle cut above 9 kHz
  const mix = filter("lowpass", 9000, 0.5);
  mix.connect(out).connect(dest);

  /** A looped noise bed, started at a random place in the buffer. */
  const noise = (buf, r) => {
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(t0, r() * NOISE_SECONDS);
    sources.add(s);
    return s;
  };
  /** An AudioParam that follows a wandering control (through `f`), scheduled ahead with the rest. */
  const drive = (param, w, f = (x) => x) => {
    param.setValueAtTime(f(w.value(0)), t0);
    params.push({ param, w, f, k: 1 });
  };
  /** Reverb (gen.py: dry × (1 − wet) + convolved × wet), then an optional slow compressor, into `to`. */
  const space = (wet, to, compress) => {
    const input = gain(1), dry = gain(1 - wet), wetG = gain(wet), conv = node(ac.createConvolver());
    conv.normalize = false;
    conv.buffer = c.ir;
    const sum = gain(1);
    input.connect(dry).connect(sum);
    input.connect(conv).connect(wetG).connect(sum);
    if (compress) {
      const k = node(ac.createDynamicsCompressor());
      k.threshold.value = compress;
      k.knee.value = 6;
      k.ratio.value = 3;
      k.attack.value = 0.08;
      k.release.value = 0.6;
      sum.connect(k).connect(to);
    } else sum.connect(to);
    return input;
  };
  /** gen.py's wind_bed: pink noise through four bands whose loudness wanders, under a gust. */
  const wind = (level) => {
    const r = sub(), src = noise(c.pink, r), gust = gain(0), lv = gain(level);
    for (const [lo, hi] of [[150, 400], [300, 800], [600, 1500], [1200, 3000]]) {
      const f = Math.sqrt(lo * hi), band = filter("bandpass", f, f / (hi - lo)), g = gain(0);
      src.connect(band).connect(g).connect(gust);
      drive(g.gain, wander(r, 30, 0, 1, 0.35), (x) => x * x);
    }
    const gw = wander(r, 40, 0.25, 1.0, 0.35);
    drive(gust.gain, gw, (x) => x ** 1.6);
    gust.connect(lv).connect(mix);
    return gw;
  };
  /** Stream players: every event rendered once and played by one buffer source. */
  const streams = [];
  const play = (buf, at, to) => {
    const s = ac.createBufferSource();
    s.buffer = buf;
    s.connect(to);
    s.start(Math.max(at, ac.currentTime));
    sources.add(s);
    s.onended = () => (s.disconnect(), sources.delete(s));
    events++;
  };
  const stream = (gen, slack, render) => streams.push({ next: queue(gen, slack), render });

  if (style === "forest") {
    const gw = wind(0.5);
    // leaves: band-passed noise fluttering fast and swelling with the gusts (gen.py: × gust³ × 0.15)
    const r = sub(), leaves = noise(c.white, r), flutter = gain(0), swell = gain(0);
    const fl = ac.createBufferSource();
    fl.buffer = c.flutter;
    fl.loop = true;
    fl.start(t0, r() * 20);
    sources.add(fl);
    fl.connect(flutter.gain);
    chain(leaves, filter("highpass", 1200), filter("highpass", 1200), filter("lowpass", 4500), filter("lowpass", 4500), flutter, swell, mix);
    // (gen.py measures the gust on the wind itself, as a share of its loudest: near 1 in the gusts)
    drive(swell.gain, gw, (x) => 0.15 * Math.min(1, x / 0.76) ** 4.8);
    const birds = gain(0.75);
    birds.connect(mix);
    const into = space(0.2, birds, -42);
    const rb = sub(), rr = sub();
    stream(birdEvents(rb, wander(rb, 60, 0.2, 1.0, 0.3)), 1, (e) => play(panned(ac, birdCall(rr, sr, e.species, e.dist), e.pan), t0 + e.t, into));
  } else if (style === "water") {
    const r = sub(), bus = space(0.15, mix);
    // the rushing bed: band-passed noise (200–1400 Hz) whose loudness wanders, × 0.5
    const bed = noise(c.white, r), lv = gain(0);
    chain(bed, filter("highpass", 200), filter("lowpass", 1400), lv, bus);
    drive(lv.gain, wander(r, 30, 0.6, 1.0, 0.35), (x) => 0.5 * x);
    // the bubbles of each step share one buffer
    const rw = sub();
    const next = queue(bubbleEvents(rw, wander(rw, 40, 0.6, 1.0, 0.3)), 0);
    streams.push({ batch: true, next, render: (list) => list.length && play(bubbleBuffer(ac, list), t0 + list[0].t, bus) });
    wind(0.12);
  } else if (style === "guzheng") {
    const body = filter("lowpass", 5200);
    body.connect(space(0.32, mix, -28));
    const r = sub(), rr = sub();
    stream(guzhengEvents(r), 3, (e) => play(panned(ac, ksPluck(rr, sr, e.freq, e.dur, e.bright, e.bend, e.decay), e.pan, e.gain), t0 + e.t, body));
  } else {
    const into = space(0.4, mix, -32);
    const r = sub(), rr = sub();
    stream(bellsEvents(r, wander(r, 60, 0, 1, 0.4)), 15, (e) => play(panned(ac, bell(rr, sr, e.freq, e.dur, e.kind), e.pan, e.gain), t0 + e.t, into));
    wind(0.06);
  }

  return {
    style,
    seed,
    advance(until) {
      if (stopped) return;
      const rel = until - t0;
      for (const p of params)
        while (p.k * p.w.period <= rel + p.w.period) {
          p.param.linearRampToValueAtTime(p.f(p.w.value(p.k)), t0 + p.k * p.w.period);
          p.k++;
        }
      for (const s of streams) {
        const due = s.next(rel);
        if (s.batch) s.render(due);
        else due.forEach(s.render);
      }
    },
    stop(fade = 2.5) {
      if (stopped) return;
      stopped = true;
      const now = ac.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + fade);
      const end = () => {
        for (const s of sources) {
          try {
            s.stop();
          } catch {}
          s.disconnect();
        }
        sources.clear();
        nodes.forEach((n) => n.disconnect());
      };
      const offline = typeof OfflineAudioContext !== "undefined" && ac instanceof OfflineAudioContext;
      if (!offline) setTimeout(end, (fade + 0.3) * 1000);
      return end;
    },
    out,
    stats: () => ({ nodes: nodes.length + sources.size, sources: sources.size, events }),
  };
}

/** The bubbles of one step in one stereo buffer, from the first one's start. */
function bubbleBuffer(ac, list) {
  const sr = ac.sampleRate, t0 = list[0].t;
  const len = Math.ceil((list[list.length - 1].t - t0 + 0.1) * sr);
  const buf = ac.createBuffer(2, len, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const att = Math.max(1, Math.round((40 * sr) / 44100));
  for (const b of list) {
    const n = Math.floor(b.d * sr), at = Math.floor((b.t - t0) * sr), a = ((b.pan + 1) * Math.PI) / 4;
    const gl = Math.cos(a) * b.amp, gr = Math.sin(a) * b.amp, k = Math.exp(-3 / (b.d * sr));
    let ph = 0, env = 1;
    for (let i = 0; i < n && at + i < len; i++) {
      ph += (2 * Math.PI * b.f0 * (1 + ((2.2 * i) / n) * b.rise)) / sr;
      const v = Math.sin(ph) * env * (i < att ? i / att : 1);
      env *= k;
      L[at + i] += v * gl;
      R[at + i] += v * gr;
    }
  }
  return buf;
}
