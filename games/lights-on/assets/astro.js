// The real sky over a place at a moment (E-212): plain functions without any network, clock or randomness. Positions are
// J2000; the Earth's turn is taken as the Earth rotation angle, which goes with them. Good to a fraction of a degree
// from 1800 to 2050, far finer than a square of the board.
import { CONSTELLATIONS, DEEP, LINES, KINDS, STARS, ZONES } from "./sky-data.js";

const RAD = Math.PI / 180;
const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD);
const turn = (d) => ((d % 360) + 360) % 360;
/** Days since J2000 (1 January 2000, 12:00 UT) of a time in ms since 1970. */
export const daysOf = (ms) => ms / 86400000 - 10957.5;

/** JPL's approximate elements for 1800 to 2050: a, e, i, L, perihelion, node, and their change per century. */
const ELEMENTS = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  Mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};
export const PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

/** Where a planet stands round the Sun, in the ecliptic of J2000 (astronomical units). */
function orbit(name, T) {
  const el = ELEMENTS[name], [a, e, i, L, w, n] = [0, 1, 2, 3, 4, 5].map((k) => el[k] + el[k + 6] * T);
  const M = turn(L - w + 180) - 180;
  let E = M + (e / RAD) * sin(M);
  for (let k = 0; k < 8; k++) E += (M - (E - (e / RAD) * sin(E))) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), o = w - n;
  return [
    (cos(o) * cos(n) - sin(o) * sin(n) * cos(i)) * x + (-sin(o) * cos(n) - cos(o) * sin(n) * cos(i)) * y,
    (cos(o) * sin(n) + sin(o) * cos(n) * cos(i)) * x + (-sin(o) * sin(n) + cos(o) * cos(n) * cos(i)) * y,
    sin(o) * sin(i) * x + cos(o) * sin(i) * y,
  ];
}
const TILT = 23.43928;
/** A direction in the ecliptic as right ascension and declination, with its distance. */
function equatorial([x, y, z]) {
  const Y = y * cos(TILT) - z * sin(TILT), Z = y * sin(TILT) + z * cos(TILT), r = Math.hypot(x, Y, Z);
  return { ra: turn(Math.atan2(Y, x) / RAD), dec: Math.asin(Z / r) / RAD, dist: r };
}
/** Every planet, the Sun (only to tell the Moon's phase; it is not shown) and the Moon at a time in ms since 1970. */
export function bodies(ms) {
  const d = daysOf(ms), T = d / 36525, earth = orbit("Earth", T), out = {};
  for (const p of PLANETS) out[p] = equatorial(orbit(p, T).map((v, k) => v - earth[k]));
  out.Sun = equatorial(earth.map((v) => -v));
  // The Moon, by the short series of the Astronomical Almanac; its longitude counts from the equinox of the day.
  const lon = 218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + 0.66 * sin(235.7 + 890534.22 * T) + 0.21 * sin(269.9 + 954397.74 * T) - 0.19 * sin(357.5 + 35999.05 * T) - 0.11 * sin(186.5 + 966404.03 * T);
  const lat = 5.13 * sin(93.3 + 483202.02 * T) + 0.28 * sin(228.2 + 960400.89 * T) - 0.28 * sin(318.3 + 6003.15 * T) - 0.17 * sin(217.6 - 407332.21 * T);
  const l = lon - 1.396971 * T;
  out.Moon = { ...equatorial([cos(lat) * cos(l), cos(lat) * sin(l), sin(lat)]), dist: 0.00257 };
  const s = out.Sun, m = out.Moon, apart = sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra);
  out.Moon.lit = (1 - apart) / 2;
  return out;
}
/** Height above the horizon and direction (north 0, east 90) of a place in the sky. */
export function horizontal(ra, dec, ms, lat, lon) {
  const era = 360 * (0.779057273264 + 1.0027378119113546 * daysOf(ms)), h = turn(era) + lon - ra;
  const alt = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h)) / RAD;
  return { alt, az: turn(Math.atan2(-cos(dec) * sin(h), sin(dec) * cos(lat) - cos(dec) * cos(h) * sin(lat)) / RAD) };
}

/**
 * The board shows the sky as a star chart: one lies on one's back, north up, and so has the east at the LEFT. That is how
 * the constellations look in the sky. true would mirror it: east at the right, as on a map of the ground, and every
 * constellation the wrong way round (Klaus kept the star chart, E-212).
 */
export const MIRROR = false;
/** The half sky on a board `w` wide and `h` high: the zenith in the middle, the horizon along the rim (rounded corners). */
export function chart(alt, az, w, h) {
  const dx = -sin(az) * (MIRROR ? -1 : 1), dy = -cos(az), z = (90 - alt) / 90;
  const rim = (Math.abs(dx / (w / 2)) ** 4 + Math.abs(dy / (h / 2)) ** 4) ** -0.25;
  // The same scale in every direction near the zenith, so that the figures keep their shape; stretched or pressed to the rim only near it.
  const k = Math.min(w, h) * 0.56, r = k * z + (rim - k) * z ** 3;
  return { x: w / 2 + dx * r, y: h / 2 + dy * r };
}

const ABOUT = {
  Mercury: "The smallest planet and the nearest to the Sun. Its year has 88 days.",
  Venus: "The brightest planet, wrapped in clouds and hotter than an oven.",
  Mars: "The red planet: its dust is rusty.",
  Jupiter: "The largest planet, with a storm larger than the Earth.",
  Saturn: "The planet with the great rings of ice.",
  Uranus: "It lies on its side as it goes round the Sun.",
  Neptune: "The farthest planet. Its year has 165 of ours.",
  Moon: "It goes round us in 27 days, about 384,000 km away.",
};
const TINT = { Mercury: "#d8cbb8", Venus: "#fff3cf", Mars: "#ff9a6b", Jupiter: "#ffe2b8", Saturn: "#f3dc9a", Uranus: "#a9ecea", Neptune: "#9db9ff", Moon: "#f4f1e6" };
const starTint = (bv) => (bv < 0 ? "#bcd2ff" : bv < 0.3 ? "#dfe9ff" : bv < 0.7 ? "#fffaf0" : bv < 1.2 ? "#ffe9c4" : "#ffcf9e");
const GREEK = { α: "Alpha", β: "Beta", γ: "Gamma", δ: "Delta", ε: "Epsilon", ζ: "Zeta", η: "Eta", θ: "Theta", ι: "Iota", κ: "Kappa", λ: "Lambda", μ: "Mu", ν: "Nu", ξ: "Xi", ο: "Omicron", π: "Pi", ρ: "Rho", σ: "Sigma", τ: "Tau", υ: "Upsilon", φ: "Phi", χ: "Chi", ψ: "Psi", ω: "Omega" };
/** How bright a star looks, in words. */
const shines = (mag) => (mag <= 1.5 ? "One of the brightest stars of the sky." : mag <= 2.5 ? "Bright: you can find it from a town too." : mag <= 3.5 ? "Easy to see away from street lamps." : mag <= 4.5 ? "Faint: it needs a dark night." : "Very faint: it needs a dark sky far from any town.");
const plain = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

/**
 * Everything above the horizon, placed on a board of w × h: `things` (planets and the Moon, then galaxies and clusters,
 * then stars, brightest first) with place, size, colour and what to say about them, and `figures`, the constellations'
 * lines and where their names go.
 */
export function skyOf({ at, lat, lon }, w, h) {
  const up = (ra, dec) => {
    const a = horizontal(ra, dec, at, lat, lon);
    return a.alt > 0 ? { ...chart(a.alt, a.az, w, h), alt: a.alt } : null;
  };
  const things = [], b = bodies(at);
  for (const name of ["Moon", ...PLANETS]) {
    const p = up(b[name].ra, b[name].dec);
    if (!p) continue;
    const far = name === "Moon" ? `${Math.round(b.Moon.lit * 100)} % of it is lit.` : `Now ${Math.round((b[name].dist * 149.6) / 10) * 10} million km from here.`;
    things.push({ ...p, kind: name === "Moon" ? "moon" : "planet", name, what: name === "Moon" ? "The Earth's companion" : "Planet", far, fact: ABOUT[name], size: { Moon: 13, Venus: 6.5, Jupiter: 6.5, Mars: 5, Saturn: 5.5, Mercury: 4, Uranus: 3.6, Neptune: 3.6 }[name], tint: TINT[name], ...(name === "Moon" ? { lit: b.Moon.lit, sun: chartToward(p, b.Sun, at, lat, lon, w, h) } : {}) });
  }
  for (const [name, ra, dec, mag, what, ly, fact] of DEEP) {
    const p = up(ra, dec);
    if (p) things.push({ ...p, kind: "deep", name, what, far: `About ${plain(ly)} light years away.`, fact: fact || "", size: 7 - mag * 0.5, tint: "#c9d8ff" });
  }
  const seen = STARS.map(([ra, dec, mag, bv, c, kind, name, letter, ly, fact]) => {
    const p = up(ra, dec);
    if (!p) return null;
    const con = CONSTELLATIONS[c][1], g = /^(\D)(.*)$/.exec(letter || "");
    const t = { ...p, kind: "star", name: name || (letter ? `${g && GREEK[g[1]] ? GREEK[g[1]] + (g[2] ? ` ${g[2]}` : "") : letter} in ${con}` : `A star in ${con}`), known: !!name, mag, what: name || !letter ? `${KINDS[kind]} in ${con}` : KINDS[kind], far: `${ly ? `About ${plain(ly)} light years away. ` : ""}${shines(mag)}`, fact: fact || "", size: Math.max(1.2, 4.5 - mag * 0.82), tint: starTint(bv) };
    things.push(t);
    return t;
  });
  const figures = [];
  for (const [c, paths] of LINES) {
    const lines = [], on = new Set();
    for (const path of paths)
      for (let i = 1; i < path.length; i++) {
        const a = seen[path[i - 1]], z = seen[path[i]];
        if (!a || !z) continue;
        lines.push([a.x, a.y, z.x, z.y]);
        on.add(a).add(z);
      }
    if (lines.length < 2) continue;
    const at = [...on];
    figures.push({ name: CONSTELLATIONS[c][1], lines, x: at.reduce((s, p) => s + p.x, 0) / at.length, y: at.reduce((s, p) => s + p.y, 0) / at.length });
  }
  return { things, figures };
}
/** The direction on the board in which the Sun lies from the Moon, in degrees: there the Moon is lit. */
function chartToward(p, sun, at, lat, lon, w, h) {
  const s = horizontal(sun.ra, sun.dec, at, lat, lon), q = chart(Math.max(-80, s.alt), s.az, w, h);
  return Math.atan2(q.y - p.y, q.x - p.x) / RAD;
}

/** The place of a time zone such as "Europe/London", in whole degrees, or null if it names none. */
export function placeOfZone(zone) {
  const [area, ...rest] = String(zone ?? "").split("/"), city = rest.join("/");
  const hit = (ZONES[area] ?? "").split(";").find((x) => x.startsWith(`${city}:`));
  if (!city || !hit) return null;
  const [lat, lon] = hit.slice(city.length + 1).split(",").map(Number);
  return { lat, lon };
}
