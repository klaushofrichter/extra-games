// What crosses Lights On's dark sky once in a while besides the shooting stars (E-214, E-219): a comet, a flying saucer, a
// string of satellites, Sputnik and, in December, Santa Claus (E-226). Their numbers are here in one place; the sounds (assets/sounds.js) last as long as they
// do. Lit squares lie over all of them, so each takes a way that is mostly dark.

/** The flying saucer: its size (px of the 1920 board), its time, which share of that it grows and shrinks, how it sways and tilts. */
export const UFO = { size: 60, ms: 7500, grow: 0.17, wobbles: 3, sway: 26, tilt: 9 };
/** The comet: slower than a shooting star, with a coma and two tails; its head's place in the picture, and how its way bends. */
export const COMET = { w: 510, h: 220, head: 105, ms: 7000, bend: 40, light: 0.68 };
/** The satellites: how many, how far apart (a little uneven), how long each needs from side to side. */
export const PEARLS = { count: 13, gap: 46, ms: 4500 };
/** Sputnik: its size (its ball at 170 of the picture's 190), its time, and its signal: so long a beep, and so long a pause. */
export const SPUTNIK = { w: 80, h: 46, ms: 10800, beep: 0.3, pause: 0.3 };

/** Santa Claus: his team's size, its time (as long as the tune), and how its way rises and falls. */
export const SANTA = { w: 290, h: 95, ms: 11500, waves: 2.5, sway: 13 };

/** How often each comes instead of a shooting star, the rarest last. */
export const CHANCES = [["comet", 1 / 15], ["pearls", 1 / 50], ["sputnik", 1 / 70], ["ufo", 1 / 120]];
/** Santa Claus flies in December only: seldom, but on the 24th and 25th a third as often as the shooting stars. `now`: the board's own day. */
export function santaChance(now = new Date()) {
  if (now.getMonth() !== 11) return 0;
  return [24, 25].includes(now.getDate()) ? (1 - CHANCES.reduce((a, [, p]) => a + p, 0)) / 4 : 1 / 90;
}
/** What the next one is, from a number between 0 and 1. */
export function nextFlyer(random, now = new Date()) {
  for (const [kind, p] of [...CHANCES, ["santa", santaChance(now)]]) if ((random -= p) < 0) return kind;
  return "meteor";
}
/** The order in which they come when called; Santa Claus only in his month. */
export const CALLED = ["ufo", "comet", "pearls", "sputnik", "santa"];
export const calledOn = (now = new Date()) => CALLED.filter((kind) => kind !== "santa" || santaChance(now) > 0);

const between = (a, b) => a + Math.random() * (b - a);

/**
 * The darkest of some ways across the map: `make()` gives one as t → point, `dark(point)` says whether no light is there.
 * Both ends in the dark count half a way more: then it may pass behind a lit street.
 */
function darkest(make, dark) {
  let best = null;
  for (let i = 0; i < 40; i++) {
    const path = make();
    let share = 0;
    for (let t = 0; t <= 40; t++) share += dark(path(t / 40)) / 41;
    if (dark(path(0)) && dark(path(1))) share += 0.5;
    if (!best || share > best.share) best = { path, share };
    if (best.share > 1.2) break;
  }
  return best;
}

/**
 * Through the whole sky at any angle, near its middle: from `before` px outside one edge to `after` px outside another, so
 * that nothing of it shows at either end. `bend`: how far it strays to one side half way.
 */
function through({ at, halfW, halfH }, before, after, bend = 0) {
  const a = between(0, 2 * Math.PI), cos = Math.cos(a), sin = Math.sin(a), x = between(-0.45, 0.45) * halfW, y = between(-0.45, 0.45) * halfH;
  const edge = (dir) => Math.min((halfW - dir * Math.sign(cos) * x) / Math.abs(cos), (halfH - dir * Math.sign(sin) * y) / Math.abs(sin));
  const from = -edge(-1) - before, far = edge(1) + after - from;
  return (t) => {
    const s = from + far * t, b = bend * Math.sin(Math.PI * t);
    return at(x + s * cos - b * sin, y + s * sin + b * cos);
  };
}

// Drawn once each: the coma's light colour and the tails'. Mostly one of the first two, from time to time another.
const LOOKS = [
  { coma: [120, 235, 200], dust: [226, 178, 190], gas: [255, 205, 214] }, // green and rose
  { coma: [135, 195, 255], dust: [140, 185, 245], gas: [215, 236, 255] }, // blue and white
  { coma: [255, 206, 130], dust: [235, 170, 120], gas: [255, 232, 190] }, // gold
  { coma: [196, 160, 255], dust: [168, 140, 230], gas: [235, 215, 255] }, // violet
  { coma: [255, 160, 150], dust: [225, 140, 150], gas: [255, 215, 205] }, // red
];
const anyLook = () => Math.floor(Math.random() < 0.7 ? between(0, 2) : between(2, LOOKS.length));
const pictures = [];
function cometPicture(i) {
  if (pictures[i]) return pictures[i];
  const { w, h, head } = COMET, look = LOOKS[i], c = document.createElement("canvas"), g = c.getContext("2d"), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = w - head - x, dy = y - h / 2, r = Math.hypot(dx, dy), u = Math.max(0, dx / (w - head));
      const fade = dx > 0 ? (1 - u) ** 1.5 * Math.min(1, dx / 22) : 0;
      const dust = 0.62 * fade * Math.exp(-(((dy + 10 * u * u) / (12 + 50 * u)) ** 2)), gas = 0.6 * fade * Math.exp(-(((dy - 5 * u) / (4 + 9 * u)) ** 2));
      // The coma ends before the picture does.
      const coma = 0.95 * Math.exp(-((r / 40) ** 1.25)) * Math.max(0, 1 - r / head), core = Math.exp(-((r / 13) ** 2));
      const all = dust + gas + coma + core, o = (y * w + x) * 4;
      if (all < 0.004) continue;
      for (let k = 0; k < 3; k++) img.data[o + k] = (dust * look.dust[k] + gas * look.gas[k] + coma * look.coma[k] + core * 255) / all;
      img.data[o + 3] = 255 * COMET.light * Math.min(1, all);
    }
  Object.assign(c, { width: w, height: h });
  g.putImageData(img, 0, 0);
  return (pictures[i] = c.toDataURL());
}

function element(cls, w, h) {
  const el = document.createElement("i");
  el.className = `lo-flyer ${cls}`;
  Object.assign(el.style, { width: `${w}px`, height: `${h}px` });
  return el;
}
const run = (el, frames, ms, delay = 0) => el.animate(frames, { duration: ms, delay, fill: "both" }).finished;
const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const FLYERS = {
  /** It grows out of nothing at one side, sways to the other and shrinks away there. */
  ufo: {
    way: ({ at, halfW, halfH }) => {
      const w = halfW - UFO.size, h = halfH - UFO.size, side = Math.random() < 0.5 ? -1 : 1;
      const a = { x: side * between(0.55, 1) * w, y: between(-1, 1) * h }, b = { x: -side * between(0.55, 1) * w, y: between(-1, 1) * h };
      return (t) => {
        const k = Math.max(0, Math.min(1, (t - UFO.grow) / (1 - 2 * UFO.grow))), go = k * k * (3 - 2 * k);
        return at(a.x + (b.x - a.x) * go, a.y + (b.y - a.y) * go + UFO.sway * Math.sin(Math.PI * k) * Math.sin(2 * Math.PI * UFO.wobbles * k));
      };
    },
    fly(into, path, { rot }) {
      const el = into.appendChild(element("lo-ufo", UFO.size, UFO.size));
      return run(el, steps(72, (t) => {
        const p = path(t), size = Math.min(1, t / UFO.grow, (1 - t) / UFO.grow), tilt = UFO.tilt * Math.sin(2 * Math.PI * UFO.wobbles * t + 1);
        return { transform: `translate(${(p.x - UFO.size / 2).toFixed(2)}px, ${(p.y - UFO.size / 2).toFixed(2)}px) rotate(${(rot + tilt).toFixed(2)}deg) scale(${(size * (2 - size)).toFixed(3)})` };
      }), UFO.ms);
    },
  },
  /** Head first through the sky in a slight bend, its tails behind it. */
  comet: {
    way: (env) => through(env, COMET.head, COMET.w, COMET.bend * (Math.random() < 0.5 ? -1 : 1)),
    fly(into, path) {
      const { w, h, head } = COMET, el = into.appendChild(element("lo-comet", w, h));
      el.style.backgroundImage = `url(${cometPicture(anyLook())})`;
      el.style.transformOrigin = `${w - head}px 50%`;
      return run(el, along(path, 36, w - head, h / 2), COMET.ms);
    },
  },
  /** One after the other on the same way through the sky. */
  pearls: {
    way: (env) => through(env, 10, 10),
    fly(into, path) {
      const a = path(0), b = path(1), speed = Math.hypot(b.x - a.x, b.y - a.y) / PEARLS.ms, el = into.appendChild(element("lo-pearls", 0, 0));
      let delay = 0;
      return Promise.all(Array.from({ length: PEARLS.count }, () => {
        const dot = el.appendChild(document.createElement("i"));
        dot.style.opacity = between(0.45, 0.65).toFixed(2);
        const at = (p) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px)`;
        const done = run(dot, [{ transform: at(a) }, { transform: at(b) }], PEARLS.ms, delay);
        delay += (PEARLS.gap * between(0.7, 1.5)) / speed;
        return done;
      }));
    },
  },
  /** Straight on, its four antennas behind it. */
  sputnik: {
    way: (env) => through(env, 10, SPUTNIK.w),
    fly(into, path) {
      const { w, h } = SPUTNIK, head = (w * 170) / 190, el = into.appendChild(element("lo-sputnik", w, h));
      el.style.transformOrigin = `${head}px 50%`;
      return run(el, along(path, 1, head, h / 2), SPUTNIK.ms);
    },
  },
  /** From the reader's left to their right, upright, up and down a little like a gallop. */
  santa: {
    way: ({ at, halfW, halfH }) => {
      const y = between(-0.8, 0.8) * (halfH - SANTA.h / 2 - SANTA.sway), far = halfW + SANTA.w / 2 + 10;
      return (t) => at(-far + 2 * far * t, y - SANTA.sway * Math.sin(2 * Math.PI * SANTA.waves * t));
    },
    fly(into, path) {
      return run(into.appendChild(element("lo-santa", SANTA.w, SANTA.h)), along(path, 72, SANTA.w / 2, SANTA.h / 2), SANTA.ms);
    },
  },
};
/** The frames of something that points where it flies, held at (hx, hy) of its picture. */
function along(path, n, hx, hy) {
  let last = null;
  return steps(n, (t) => {
    const p = path(t), q = path(Math.min(1, t + 0.01)), r = path(Math.max(0, t - 0.01));
    let a = (Math.atan2(q.y - r.y, q.x - r.x) * 180) / Math.PI;
    if (last !== null) a += 360 * Math.round((last - a) / 360); // never the long way round
    last = a;
    return { transform: `translate(${(p.x - hx).toFixed(2)}px, ${(p.y - hy).toFixed(2)}px) rotate(${a.toFixed(2)}deg)` };
  });
}

/**
 * Sends one across `into`. `env`: at(x, y) from the reader's view (0, 0 the map's middle) to the map's px, dark(point),
 * halfW and halfH of the map as the reader sees it, rot its turn. False when hardly any way is dark, unless `anyway`.
 */
export function launch(kind, into, env, anyway = false) {
  const f = FLYERS[kind], best = darkest(() => f.way(env), env.dark);
  if (!anyway && best.share < 0.9) return false;
  const before = into.children.length;
  const done = f.fly(into, best.path, env), el = into.children[before];
  done.finally(() => el.remove()).catch(() => {});
  return true;
}
