// What moves on the board: the water with its waves, the current, palms in the wind, fish, boats at their ropes, gulls, now
// and then dolphins or a whale, and the lighthouses' beams. Two WebGL layers, one under the tiles and one over them, which
// follow the map's camera. It watches how fast the screen keeps up and does less when it doesn't; without WebGL there is
// no life, and the painter paints the water instead.
import { ATLAS, SHEET } from "./atlas.js";
import { airAt, airWay, flight, flock, fly, inSwing, inTurn, LARGE, LARGE_CLOCK, leapOver, LEAPERS, placesOf, stays, SURPRISES, swim, visitor, wayOf, waterOnly } from "./guests.js";
import { FAR } from "./paint.js";
import { noise, place, warp, ways } from "./shape.js";
import { TILES } from "./tiles.js";

const SPAN = 48, FINE = 32; // the sea's data: 48 × 48 tiles, coming round again, 32 × 32 spots each
const HEAD = `#version 300 es
precision highp float;`;
const VIEW = `uniform vec2 view; uniform vec3 cam; uniform float angle, time;
vec2 toMap(vec2 p) { float c = cos(angle), s = sin(angle); p /= cam.z; return cam.xy + vec2(p.x * c + p.y * s, -p.x * s + p.y * c); }`;
const FULL = `${HEAD}
in vec2 corner; out vec2 at; uniform vec2 view;
void main() { gl_Position = vec4(corner * 2. - 1., 0., 1.); at = vec2(corner.x - .5, .5 - corner.y) * view; }`;
const WATER = `${HEAD}
${VIEW}
in vec2 at; out vec4 color; uniform sampler2D depths, laid, rough; uniform vec3 open;
const float FAR = ${FAR.toFixed(3)};
vec3 sea(float d) { return d < .09 ? mix(vec3(.62,.92,.84), vec3(.38,.8,.77), d / .09) : d < .2 ? mix(vec3(.38,.8,.77), vec3(.21,.65,.73), (d - .09) / .11) : mix(vec3(.21,.65,.73), vec3(.085,.44,.6), min(1., (d - .2) / .24)); }
void main() {
  vec2 w = toMap(at);
  // At the end there is open water all round, as far as it has spread (open: from where, and how far).
  bool here = texelFetch(laid, ivec2(mod(floor(w + .5), ${SPAN}.)), 0).r > .5 && max(abs(w.x - cam.x), abs(w.y - cam.y)) < ${SPAN / 2}.;
  float wide = here ? 1. : clamp((open.z - distance(w, open.xy)) / 2.5, 0., 1.);
  if (wide <= 0.) discard;
  vec4 D = here || open.z <= 0. ? texture(depths, (w + .5) / ${SPAN}.) : vec4(0.);
  float d = -(D.r * 2. - 1.) * FAR, river = (D.g * 2. - 1.) * FAR, t = time;
  vec4 slow = texture(rough, w * .13 + t * vec2(.0021, .0013)), a = texture(rough, w * .55 + t * vec2(.011, .006)), b = texture(rough, w * .9 - t * vec2(.008, .013) + slow.rg * .1);
  vec3 c = sea(max(0., d + (slow.b - .5) * .17));
  float swell = a.r + b.g - 1.;
  c *= 1. + swell * .3;
  // Light that the waves gather: on the sand below, and as glints on top.
  float net = pow(max(0., 1. - abs(a.g - b.r) * 2.2), 9.);
  c += vec3(.55, .6, .45) * max(0., net) * .34 * smoothstep(.34, .02, d);
  c += vec3(1., .97, .85) * smoothstep(.4, .75, swell) * .3;
  // The current goes its way in streaks, darker than the sea.
  float stream = smoothstep(-.05, .035, river);
  if (stream > 0.) {
    // Noise carried along the stream, twice, each fading out while it starts anew.
    vec2 way = D.ba * 2. - 1.; float p = fract(t * .3), q = fract(t * .3 + .5);
    float f = mix(texture(rough, w * 1.35 - way * p * .32).g, texture(rough, w * 1.35 + .37 - way * q * .32).g, abs(p * 2. - 1.));
    float g = mix(texture(rough, w * 3.1 - way * p * .7).r, texture(rough, w * 3.1 + .61 - way * q * .7).r, abs(p * 2. - 1.));
    c = mix(c, vec3(.025, .29, .47) + vec3(.03, .13, .15) * (f - .3), stream * .72);
    c += vec3(.55, .72, .75) * smoothstep(.56, .72, f * .55 + g * .45) * stream * .42;
  }
  // Waves run up the beaches: crests that come in, break and thin out, and the wet line where they end.
  if (d < .24) {
    float broken = texture(rough, w * 1.3 + slow.rg * .2).r, front = d * 36. + t * .85 + (slow.r - .5) * 9.;
    float crest = smoothstep(.72, .98, sin(front)) * smoothstep(.22, .06, d) * smoothstep(.38, .62, broken + (.12 - d) * 1.2);
    float line = .014 + .012 * sin(t * .85 + (slow.r - .5) * 9.);
    float wash = smoothstep(line + .016, line, d) * (.6 + .4 * broken);
    c = mix(c, vec3(1.), clamp(crest * .62 + wash * .8, 0., .9));
  }
  color = vec4(c, 1.) * wide;
}`;
const CLOUDS = `${HEAD}
${VIEW}
in vec2 at; out vec4 color; uniform sampler2D laid, rough; uniform vec3 open;
void main() {
  vec2 w = toMap(at);
  if (texelFetch(laid, ivec2(mod(floor(w + .5), ${SPAN}.)), 0).r < .5 && distance(w, open.xy) > open.z - 2.) discard;
  float n = texture(rough, w * .035 + time * vec2(.0035, .0021)).b * .65 + texture(rough, w * .09 + time * vec2(.0047, .0025)).r * .35;
  color = vec4(0., .05, .1, 1.) * smoothstep(.53, .66, n) * .2;
}`;
// Mist over the places round the land; where a tile comes to lie it clears.
const MIST = `${HEAD}
${VIEW}
in vec2 at; out vec4 color; uniform sampler2D rough, mist; uniform float tone;
void main() {
  vec2 w = toMap(at);
  float k = texture(mist, (w + .5) / ${SPAN}.).r;
  if (k < .01) discard;
  vec2 rim = view * .5 - abs(at);
  k *= smoothstep(0., 60., min(rim.x, rim.y)); // it thins out where the window ends
  vec2 drift = time * vec2(.0065, .0035);
  float a = texture(rough, w * .11 + drift).b, b = texture(rough, w * .27 - drift * 1.7 + a * .12).r, n = a * .6 + b * .4;
  float thick = smoothstep(.3, .95, k * 1.15 + (n - .5) * 1.25);
  vec3 c = mix(vec3(.7, .79, .84), vec3(.97, .985, 1.), smoothstep(.3, .68, b * .65 + a * .35));
  c *= mix(vec3(.5, .58, .66), vec3(1.), tone);
  color = vec4(c, 1.) * thick * mix(.7, .84, tone);
}`;
// A picture from the sheet: its place, size and turn, how it sways, when it appeared, and its tint.
const SPRITE = `${HEAD}
${VIEW}
in vec2 corner; in vec4 where; in vec4 box; in vec4 how; in vec4 tint; out vec2 uv; out vec4 dye;
uniform vec2 shade; uniform sampler2D rough;
void main() {
  float q = clamp((time - how.z) / .7, 0., 1.) - 1., grow = 1. + 1.9 * q * q * q + .9 * q * q; // (no pow: it knows no negative numbers)
  vec2 p = (corner - .5) * where.zw * grow; float s = sin(how.x), c = cos(how.x);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  float gust = texture(rough, where.xy * .06 - time * vec2(.021, .012)).r, lean = (gust * 1.7 - .35) * how.y;
  vec2 wind = vec2(.86, .5);
  p += wind * lean * (.55 + .3 * sin(time * 1.9 + how.w)) + vec2(sin(time * 2.6 + how.w + corner.x * 2.), cos(time * 2.2 + how.w * 1.7 + corner.y * 2.)) * lean * .16;
  p += where.xy + shade * (.6 + .4 * grow) - cam.xy;
  float C = cos(angle), S = sin(angle);
  p = vec2(p.x * C - p.y * S, p.x * S + p.y * C) * cam.z / view * 2.;
  gl_Position = vec4(p.x, -p.y, 0., 1.); uv = (box.xy + corner * box.zw) / vec2(${SHEET[0]}., ${SHEET[1]}.); dye = tint;
}`;
const SHOW = `${HEAD}
in vec2 uv; in vec4 dye; out vec4 color; uniform sampler2D atlas; uniform vec2 shade;
void main() { vec4 t = texture(atlas, uv); color = shade.x != 0. ? vec4(.02, .1, .14, 1.) * t.a * .34 * dye.a : vec4(mix(t.rgb, dye.rgb * t.a, step(.5, dye.r + dye.g + dye.b) * .45), t.a) * dye.a; }`;
const NUMBERS = 16;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "no link");
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
/** Clouds of numbers that repeat without a seam: four different ones. */
function rough(gl) {
  const n = 256, d = new Uint8Array(n * n * 4), wave = (x, y, k, o) => {
    let s = 0, a = 0.5, f = k;
    for (let i = 0; i < 4; i++) {
      const u = (x / n) * f, v = (y / n) * f, X = Math.floor(u), Y = Math.floor(v), g = (p, q) => noise((((X + p) % f) + f) % f + o, (((Y + q) % f) + f) % f + o + i * 31);
      let p = u - X, q = v - Y; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q);
      s += a * ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q); a /= 2; f *= 2;
    }
    return s / 0.9375;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = 4 * (y * n + x); d[i] = 255 * wave(x, y, 8, 3); d[i + 1] = 255 * wave(x, y, 7, 57); d[i + 2] = 255 * wave(x, y, 6, 113); d[i + 3] = 255; }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return t;
}
function setLaid(gl, map) {
  const l = new Uint8Array(SPAN * SPAN), m = (v) => ((v % SPAN) + SPAN) % SPAN;
  for (const t of map) l[m(t.y) * SPAN + m(t.x)] = 255;
  gl.activeTexture(gl.TEXTURE1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SPAN, SPAN, 0, gl.RED, gl.UNSIGNED_BYTE, l);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
}

/**
 * @param {HTMLElement} under  where the water lies (first in it), and @param {HTMLElement} over  what moves over the tiles
 * @param {{ sky: HTMLElement, atlas: CanvasImageSource, camera: () => { x: number, y: number, size: number, angle: number }, onFail: (why: string) => void, onSight?: (what: string) => void }} o
 *   view: gives (x, y) => whether a place is in full view, under no box or window (E-331); sky: over the flags, where the large guests in the air fly (E-326); angle in degrees; onSight: a whale or dolphins come up
 */
export function life(under, over, o) {
  const canvas = (cls, parent) => { const c = document.createElement("canvas"); c.className = cls; parent.prepend(c); return c; };
  const a = canvas("cq-sea", under), b = canvas("cq-life", over), ask = { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" };
  const A = a.getContext("webgl2", { ...ask, alpha: true }), B = A && b.getContext("webgl2", ask);
  const c = canvas("cq-flyers", o.sky), sky = c.getContext("2d");
  const bye = () => { a.remove(); b.remove(); c.remove(); };
  if (!A || !B) return bye(), null;
  let gone = false, level = 0, frame = 0, clouds, mist, sprites, water, count = 0, still = [], map = [], plans = new Map(), born = new Map(), dirty = true;
  const start = performance.now(), now = () => (performance.now() - start) / 1000 + 20;
  const fail = (e) => { if (gone) return; destroy(); o.onFail(String(e?.message ?? e)); };
  const quad = (gl, p) => { const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, "corner"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); };
  const units = (gl, u, all) => all.forEach((n, i) => u[n] && gl.uniform1i(u[n], i));
  let numbers = new Float32Array(NUMBERS * 512), store = null, vaoFull = null, vaoMist = null, vaoSprite = null;
  try {
    water = program(A, FULL, WATER);
    A.useProgram(water.p); quad(A, water.p); units(A, water.u, ["depths", "laid", "rough"]);
    A.activeTexture(A.TEXTURE2); rough(A);
    A.activeTexture(A.TEXTURE0); A.bindTexture(A.TEXTURE_2D, A.createTexture());
    A.texStorage2D(A.TEXTURE_2D, 1, A.RGBA8, SPAN * FINE, SPAN * FINE);
    for (const k of [A.TEXTURE_MIN_FILTER, A.TEXTURE_MAG_FILTER]) A.texParameteri(A.TEXTURE_2D, k, A.LINEAR);
    A.activeTexture(A.TEXTURE1); A.bindTexture(A.TEXTURE_2D, A.createTexture()); setLaid(A, []);
    clouds = program(B, FULL, CLOUDS); mist = program(B, FULL, MIST); sprites = program(B, SPRITE, SHOW);
    vaoFull = B.createVertexArray(); B.bindVertexArray(vaoFull); quad(B, clouds.p);
    vaoMist = B.createVertexArray(); B.bindVertexArray(vaoMist); quad(B, mist.p);
    vaoSprite = B.createVertexArray(); B.bindVertexArray(vaoSprite); quad(B, sprites.p);
    store = B.createBuffer(); B.bindBuffer(B.ARRAY_BUFFER, store);
    ["where", "box", "how", "tint"].forEach((n, i) => { const l = B.getAttribLocation(sprites.p, n); B.enableVertexAttribArray(l); B.vertexAttribPointer(l, 4, B.FLOAT, false, NUMBERS * 4, i * 16); B.vertexAttribDivisor(l, 1); });
    B.useProgram(clouds.p); units(B, clouds.u, ["atlas", "laid", "rough"]);
    B.useProgram(mist.p); units(B, mist.u, ["atlas", "laid", "rough", "mist"]);
    B.activeTexture(B.TEXTURE3); B.bindTexture(B.TEXTURE_2D, B.createTexture());
    for (const k of [B.TEXTURE_MIN_FILTER, B.TEXTURE_MAG_FILTER]) B.texParameteri(B.TEXTURE_2D, k, B.LINEAR);
    B.useProgram(sprites.p); units(B, sprites.u, ["atlas", "laid", "rough"]);
    B.activeTexture(B.TEXTURE2); rough(B);
    B.activeTexture(B.TEXTURE1); B.bindTexture(B.TEXTURE_2D, B.createTexture()); setLaid(B, []);
    B.activeTexture(B.TEXTURE0); B.bindTexture(B.TEXTURE_2D, B.createTexture());
    B.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    B.texImage2D(B.TEXTURE_2D, 0, B.RGBA, B.RGBA, B.UNSIGNED_BYTE, o.atlas);
    B.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    B.generateMipmap(B.TEXTURE_2D); B.texParameteri(B.TEXTURE_2D, B.TEXTURE_MIN_FILTER, B.LINEAR_MIPMAP_LINEAR);
    B.enable(B.BLEND); B.blendFunc(B.ONE, B.ONE_MINUS_SRC_ALPHA);
  } catch (e) { bye(); return null; }
  for (const c of [a, b]) c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fail("the graphics were lost"); });

  // ---------- what there is to draw ----------
  const put = (list, name, x, y, size, turn, { sway = 0, since = 0, phase = 0, alpha = 1, dye = null, wide = 1 } = {}) => {
    const [sx, sy, w, h] = ATLAS[name], k = size / Math.max(w, h);
    list.push(x, y, w * k, h * k * wide, sx, sy, w, h, turn, sway, since, phase, ...(dye ?? [0, 0, 0]), alpha);
  };
  function settle() {
    dirty = false;
    const low = [], high = [];
    for (const [k, p] of plans) {
      const since = born.get(k) ?? 0;
      p.boats.forEach((q, i) => put(low, q[2], q[0], q[1], q[3], q[4], { sway: 0.012, since, phase: q[0] * 9 + i }));
      for (const q of p.plants) put(high, q[2], q[0], q[1], q[3], q[4], { sway: q[2].startsWith("palm") ? 0.034 : 0.012, since: since + ((q[0] * 7.3 + q[1] * 3.1) % 1 + 1) % 1 * 0.5, phase: (q[0] * 13 + q[1] * 29) % 6.28 });
    }
    still = [low, high];
  }
  const swarms = () => [...plans].flatMap(([k, p]) => p.fish.map((q, i) => ({ q, i, since: born.get(k) ?? 0 })));
  const lights = () => [...plans].filter(([, p]) => p.light).map(([k, p]) => ({ x: p.light[0], y: p.light[1], since: born.get(k) ?? 0 }));

  // ---------- who comes by (guests.js) ----------
  let visit = null, called = false, flags = new Set(), next = now() + 60, birds = null, nextBirds = now() + 45, last = "", lastFlock = null;
  const swiped = inTurn(SURPRISES); // whom a swipe brings
  const tileAt = (x, y) => map.find((t) => Math.round(x) === t.x && Math.round(y) === t.y);
  /** Whether x, y lies in open water, `room` tiles clear of any coast, bridge and lighthouse. */
  function free(x, y, room) {
    if (!tileAt(x, y) || -(depth(x, y) ?? 1) < room) return false;
    return map.every((t) => Math.abs(t.x - x) >= 1.6 || Math.abs(t.y - y) >= 1.6 || ((!TILES.get(t.id).tower || Math.hypot(t.x - x, t.y - y) > room + 0.2) && ways(t.id).lines.every((l, i) => !l || TILES.get(t.id).parts[i].kind !== "road" || l.every((q) => { const p = warp(place(t, q)); return Math.hypot(p[0] - x, p[1] - y) > room; }))));
  }
  /** A stretch of open water: [x, y, heading], or null. */
  function openWater(length, room) {
    for (let i = 0; i < 40 && map.length; i++) {
      const t = map[Math.floor(Math.random() * map.length)], x = t.x + Math.random() - 0.5, y = t.y + Math.random() - 0.5, h = Math.random() * 6.283;
      if ([-0.5, -0.25, 0, 0.25, 0.5].every((k) => free(x + Math.cos(h) * length * k, y + Math.sin(h) * length * k, room))) return [x, y, h];
    }
    return null;
  }
  /** Whether a whole tile is on the screen. */
  function seen(t) {
    const c = o.camera(), r = (c.angle * Math.PI) / 180, C = Math.cos(r), S = Math.sin(r), far = (Math.abs(C) + Math.abs(S)) / 2, x = t.x - c.x, y = t.y - c.y;
    return Math.abs(x * C - y * S) + far <= over.clientWidth / c.size / 2 && Math.abs(x * S + y * C) + far <= over.clientHeight / c.size / 2;
  }
  const any1 = (list) => list[Math.floor(Math.random() * list.length)] ?? null;
  /** Places for the large guests: the tiles on the screen that are water only, and once the game is over the open sea
   *  between and beyond them, too. `less`: how much better another place would be (a flag, fish, the spring or the whirlpool). */
  function waters() {
    // While the game goes on a place under a box is only the last choice; the sea at the end has room enough without them (E-331).
    const open = o.view?.() ?? (() => true), all = map.flatMap((t, i) => (waterOnly(TILES.get(t.id)) && seen(t) && (!sea.goal || open(t.x, t.y)) ? [{ x: t.x, y: t.y, less: (open(t.x, t.y) ? 0 : 8) + (flags.has(i) ? 4 : 0) + (plans.get(`${t.x},${t.y}`)?.fish.length ? 2 : 0) + (t.id === "spring" || t.id === "lake" ? 1 : 0), ...(t.id === "lake" ? { pool: warp([t.x, t.y]) } : {}) }] : []));
    if (!sea.goal) return all;
    const c = o.camera(), laid = new Set(map.map((t) => `${t.x},${t.y}`)), far = Math.ceil(Math.hypot(over.clientWidth, over.clientHeight) / 2 / c.size);
    for (let y = Math.round(c.y) - far; y <= c.y + far; y++) for (let x = Math.round(c.x) - far; x <= c.x + far; x++) if (!laid.has(`${x},${y}`) && Math.hypot(x - sea.x, y - sea.y) < sea.r - 1 && seen({ x, y }) && open(x, y)) all.push({ x, y, less: 0 });
    return all;
  }
  const coast = new Map();
  function depth(x, y) { const d = coast.get(`${Math.round(x)},${Math.round(y)}`); if (!d) return null; const i = Math.min(FINE - 1, Math.floor((x + 0.5 - Math.floor(x + 0.5)) * FINE)), j = Math.min(FINE - 1, Math.floor((y + 0.5 - Math.floor(y + 0.5)) * FINE)); return (d[4 * (j * FINE + i)] / 127 - 128 / 127) * FAR; }
  /** A place for one of those that come by: for the leaping ones two tiles of water only (E-305), for the others open water. */
  const berth = (what, length, room) => (LEAPERS.includes(what) ? leapOver(waters(), Math.random) : openWater(length, room));
  /** Where a large guest may come now: on water of its own, or for those in the air a way over the map, once the game is in
   *  full swing, and over the finished sea (E-332): right across it, through a place in full view. */
  function largeSpot(what, tiles) {
    if (!LARGE[what].air) return wayOf(what, tiles, Math.random);
    const open = o.view?.() ?? (() => true), on = map.filter(seen), best = on.filter((t) => open(t.x, t.y)), at = any1(best.length ? best : on.length ? on : map);
    return at && (sea.goal || inSwing(map)) ? airWay(what, at, Math.random() * 6.283, clear, reach(at)) : null;
  }
  /** As far as the screen goes from a place, in tiles. */
  const reach = (at) => { const c = o.camera(); return Math.hypot(over.clientWidth, over.clientHeight) / c.size / 2 + Math.hypot(at.x - c.x, at.y - c.y) + 0.5; };
  function come(what, spot) { visit = { what, spot, from: now(), large: what in LARGE, lasts: spot[3]?.lasts ?? stays(what) }; last = what; o.onSight?.(what); }
  function visitors(t, low, top, guest, air) {
    // The large ones have a clock of their own (E-301), and wait for water if there is none.
    if (!o.calm && !visit && map.length && LARGE_CLOCK.due(Date.now())) {
      const tiles = waters();
      LARGE_CLOCK.came((what) => { const spot = largeSpot(what, tiles); if (spot) come(what, spot); return !!spot; }, Date.now());
    }
    if (!o.calm && !visit && t > next) {
      const what = visitor(last, Math.random()), spot = berth(what, what === "whale" || what === "octopus" ? 0.5 : 0.7, what === "whale" ? 0.24 : 0.13);
      next = t + (spot ? 80 + Math.random() * 110 : 12);
      if (spot) come(what, spot);
    }
    if (visit) {
      const s = t - visit.from;
      if (s >= visit.lasts) { visit = null; if (called) { called = false; me.surprise(); } } else swim(put, ...(LARGE[visit.what]?.air ? air : [visit.large ? guest : low, top]), visit.what, s, visit.spot, t, clear);
    }
    if (!o.calm && !birds && t > nextBirds && map.length) flyOver(flock(lastFlock, Math.random()));
    if (birds) {
      const along = birds.first + (t - birds.from) * birds.kind.pace;
      if (along > birds.last) { birds = null; nextBirds = t + 70 + Math.random() * 90; }
      else fly(put, top, birds, along, t, clear);
    }
  }
  /** How well x, y is seen in the air, from 0 to 1: over the tiles and a little way into the mist round them (Klaus), and
   *  over the open sea once the game is over. */
  function clear(x, y) {
    let d = sea.goal ? Math.max(0, Math.hypot(x - sea.x, y - sea.y) - sea.r + 1) : 9;
    for (const t of map) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - t.x) - 0.5), Math.max(0, Math.abs(y - t.y) - 0.5)));
    return Math.min(1, Math.max(0, (1.05 - d) / 0.8));
  }
  function flyOver(kind) {
    const [least, most] = kind.n, h = Math.random() * 6.283, on = map.filter(seen), over1 = any1(on.length ? on : map);
    if (!over1) return;
    birds = { kind, from: now(), h, x: over1.x, y: over1.y, n: least + Math.floor(Math.random() * (most - least + 1)), ...flight(kind, over1, h, clear, reach(over1)) };
    lastFlock = kind;
    o.onSight?.(kind.bird);
  }
  let schools = [], lamps = [];

  // ---------- mist ----------
  const fog = new Float32Array(SPAN * SPAN), wish = new Float32Array(SPAN * SPAN), bytes = new Uint8Array(SPAN * SPAN);
  let blown = 0, misty = false, moving = true;
  /** The mist comes and goes softly; false when there is none. */
  function blow(t) {
    const dt = Math.min(0.1, t - blown); blown = t;
    if (moving) {
      moving = misty = false;
      for (let i = 0; i < fog.length; i++) {
        const d = wish[i] - fog[i];
        if (d) { fog[i] = Math.abs(d) < 0.01 ? wish[i] : fog[i] + d * (1 - Math.exp(-dt * (d < 0 ? 2.6 : 1.3))); moving = true; }
        if (fog[i]) misty = true;
        bytes[i] = 255 * fog[i];
      }
      B.activeTexture(B.TEXTURE3); B.pixelStorei(B.UNPACK_ALIGNMENT, 1);
      B.texImage2D(B.TEXTURE_2D, 0, B.R8, SPAN, SPAN, 0, B.RED, B.UNSIGNED_BYTE, bytes);
      B.activeTexture(B.TEXTURE0);
    }
    return misty;
  }

  // ---------- drawing ----------
  const sharp = o.sharp ?? 1, sea = { x: 0, y: 0, r: 0, goal: 0, pace: 1, t: 0 };
  let tone = 1;
  function fitCanvas() {
    for (const [c1, k] of [[a, LEVELS[level].sea], [b, 1], [c, 1]]) {
      const w = Math.max(1, Math.round(under.clientWidth * sharp * k)), h = Math.max(1, Math.round(under.clientHeight * sharp * k));
      if (c1.width !== w || c1.height !== h) { c1.width = w; c1.height = h; }
    }
  }
  function common(gl, u, t) { const c = o.camera(); gl.uniform2f(u.view, under.clientWidth, under.clientHeight); if (u.open) gl.uniform3f(u.open, sea.x, sea.y, sea.r); if (u.tone) gl.uniform1f(u.tone, tone); if (u.cam) { gl.uniform3f(u.cam, c.x, c.y, c.size); gl.uniform1f(u.angle, (c.angle * Math.PI) / 180); gl.uniform1f(u.time, t); } }
  /** An error here must not stop the map: the painter takes over. */
  let drawn = false, flown = false;
  function draw() { drawn = true; try { frameNow(); } catch (e) { console.error("Leeward's living sea:", e); fail(e); } }
  function frameNow() {
    if (gone || !under.clientWidth) return;
    const t = now();
    fitCanvas();
    if (sea.goal) sea.r = Math.min(sea.goal, sea.r + Math.min(0.1, Math.max(0, t - sea.t)) * sea.pace); sea.t = t;
    if (dirty) { settle(); schools = swarms(); lamps = lights(); }
    A.viewport(0, 0, a.width, a.height); A.clearColor(0, 0, 0, 0); A.clear(A.COLOR_BUFFER_BIT);
    A.useProgram(water.p); common(A, water.u, t); A.drawArrays(A.TRIANGLE_STRIP, 0, 4);

    const low = [], top = [], glow = [], guest = [], air = [[], []]; // air: what lies under a flyer (fire, trails), and the flyer
    // Each fish swims a stretch, dives, and comes up again behind: the swarm goes on and stays where it is.
    for (const { q: [x, y, name, size, h], i, since } of schools) {
      const p = (((t * (0.085 + (i % 3) * 0.012) + i * 0.37 + x * 0.61) % 1) + 1) % 1, go = (p - 0.5) * 0.17, side = Math.sin(t * 0.9 + i * 2.1) * 0.012;
      put(low, name, x + Math.cos(h) * go - Math.sin(h) * side, y + Math.sin(h) * go + Math.cos(h) * side, size, h + Math.sin(t * 5 + i * 2) * 0.1, { since, alpha: 0.96 * Math.min(1, 7 * p, 7 * (1 - p)) });
    }
    if (!o.calm || visit) visitors(t, low, top, guest, air);
    for (const s of lamps) for (const k of [0, Math.PI]) { const q = t * 0.42 + s.x + k; put(glow, "beam", s.x + Math.cos(q) * 0.52, s.y + Math.sin(q) * 0.52, 0.98, q, { since: s.since, alpha: 0.75, dye: [1, 0.93, 0.62] }); }
    B.viewport(0, 0, b.width, b.height); B.clearColor(0, 0, 0, 0); B.clear(B.COLOR_BUFFER_BIT);
    B.useProgram(sprites.p); common(B, sprites.u, t); B.bindVertexArray(vaoSprite);
    const [boats, plants] = still, parts = [low, boats, plants, glow, top, guest, ...air], all = parts.reduce((n, l) => n + l.length, 0);
    if (numbers.length < all) numbers = new Float32Array(all * 1.5);
    let n = 0; const from = parts.map((l) => { const f = n; numbers.set(l, n); n += l.length; return [f / NUMBERS, l.length / NUMBERS]; });
    B.bindBuffer(B.ARRAY_BUFFER, store); B.bufferData(B.ARRAY_BUFFER, numbers.subarray(0, all), B.DYNAMIC_DRAW);
    const some = ([f, k], sx = 0, sy = sx) => { if (!k) return; ["where", "box", "how", "tint"].forEach((name, i) => B.vertexAttribPointer(B.getAttribLocation(sprites.p, name), 4, B.FLOAT, false, NUMBERS * 4, f * NUMBERS * 4 + i * 16)); B.uniform2f(sprites.u.shade, sx, sy); B.drawArraysInstanced(B.TRIANGLE_STRIP, 0, 4, k); };
    // A large guest in the air is drawn first and handed on to the layer over the flags; then this one is emptied for the rest.
    const flying = from[6][1] + from[7][1] > 0;
    if (flying || flown) sky.clearRect(0, 0, c.width, c.height);
    if (flying) { some(from[6]); some(from[7], 0.09, 0.11); some(from[7]); sky.drawImage(b, 0, 0); B.clear(B.COLOR_BUFFER_BIT); }
    flown = flying;
    some(from[0]); some(from[1], 0.014); some(from[1]);
    some(from[2], 0.026); some(from[2]);
    some(from[3]);
    if (blow(t)) { B.useProgram(mist.p); common(B, mist.u, t); B.bindVertexArray(vaoMist); B.drawArrays(B.TRIANGLE_STRIP, 0, 4); }
    if (!o.calm) { B.useProgram(clouds.p); common(B, clouds.u, t); B.bindVertexArray(vaoFull); B.drawArrays(B.TRIANGLE_STRIP, 0, 4); }
    B.useProgram(sprites.p); B.bindVertexArray(vaoSprite);
    some(from[5]); // over the mist, or nobody would see them at the rim
    some(from[4], 0.09, 0.11); some(from[4]);
    count++;
  }

  // ---------- keeping pace ----------
  // Between the map's own moves it draws every second frame. When the screen falls behind for a while, the water gets
  // coarser, then slower too; if that isn't enough, the painter takes over and nothing moves.
  const LEVELS = [{ sea: 1, every: 2 }, { sea: 0.6, every: 2 }, { sea: 0.45, every: 3 }];
  let tick = 0, before = 0, slow = 0, watched = 0, late = 0;
  function set(l) { if (l >= LEVELS.length) return void fail("too slow"); level = l; slow = watched = 0; }
  function loop(ts) {
    if (gone) return;
    frame = requestAnimationFrame(loop);
    const dt = ts - before; before = ts;
    if (document.hidden) return void (slow = watched = late = 0);
    // One long pause is a computer that was busy or asleep; many of them with hardly a quick frame between, it is far too slow for this.
    late = dt > 400 ? late + 1 : Math.max(0, late - 0.5);
    if (late >= 5) return void ((late = 0), set(level + 1));
    const { every } = LEVELS[level];
    // The map draws the sea itself when it moves: once a frame is enough.
    if (every && ++tick % every === 0 && !drawn) draw();
    drawn = false;
    watched++; if (dt > 27) slow++;
    if (watched >= 150) { if (slow > watched * 0.4) return void set(level + 1); slow = watched = 0; }
  }
  set(0);
  frame = requestAnimationFrame(loop);

  function destroy() { gone = true; cancelAnimationFrame(frame); for (const gl of [A, B]) gl.getExtension("WEBGL_lose_context")?.loseContext(); bye(); }
  const me = {
    /** The map changed: only laid tiles have water. */
    setMap(m) {
      map = m;
      setLaid(A, m); setLaid(B, m);
      const here = new Set(m.map((t) => `${t.x},${t.y}`));
      for (const l of [plans, born, coast]) for (const k of l.keys()) if (!here.has(k)) l.delete(k);
      dirty = true;
      B.activeTexture(B.TEXTURE0);
    },
    /** Where the mist lies: [x, y, how thick from 0 to 1]. */
    setMist(places) { const m = (v) => ((v % SPAN) + SPAN) % SPAN; wish.fill(0); for (const [x, y, k] of places) wish[m(y) * SPAN + m(x)] = k; moving = true; },
    /** A tile's picture came: its plants, fish and boats, and its depths. `fresh`: they grow now. */
    tile(key, plan, depths, fresh) {
      const [x, y] = key.split(",").map(Number), m = (v) => ((v % SPAN) + SPAN) % SPAN;
      if (!born.has(key)) born.set(key, fresh ? now() : 0);
      plans.set(key, plan); coast.set(key, depths);
      A.activeTexture(A.TEXTURE0);
      A.texSubImage2D(A.TEXTURE_2D, 0, m(x) * FINE, m(y) * FINE, FINE, FINE, A.RGBA, A.UNSIGNED_BYTE, depths);
      dirty = true;
    },
    /** The open water spreads from x, y as far as `far` tiles, within about `seconds`; far 0: there is none. */
    spread(x, y, far, seconds) { if (far && sea.goal) sea.goal = Math.max(sea.goal, far); else Object.assign(sea, { x, y, r: 0, goal: far, pace: far / seconds }); },
    /** How bright the mist is, from 0 (dusk) to 1. */
    setTone(k) { tone = k; },
    draw, destroy,
    /** A guest now, whatever the clock says; false if there is no water for it, or one of the large ones is here. */
    call(what) {
      if (visit?.large) return false;
      const way = what in LARGE ? largeSpot(what, waters()) : berth(what, 0.6, 0.13);
      if (way) come(what, way);
      return !!way;
    },
    /** The next of the large ones, in turn (Klaus); who has no place now comes after the one that has (E-328). While one is here the next waits
     *  until it has gone. */
    surprise() {
      if (visit?.large) { called = true; return false; }
      return swiped.next((what) => me.call(what));
    },
    /** The large one that is on the place x, y now, with all its places; or null. */
    guestAt(x, y) {
      // One in the air is quick: a tap near it will do.
      if (visit && LARGE[visit.what]?.air) { const s = now() - visit.from, places = placesOf(visit.what, s, visit.spot), [u, v] = airAt(visit.what, s, visit.spot); return places.length && clear(u, v) > 0 && Math.hypot(u - x, v - y) < Math.max(0.8, LARGE[visit.what].pace * 0.4) ? { what: visit.what, places } : null; }
      const on = visit?.large ? placesOf(visit.what, now() - visit.from, visit.spot) : [];
      return on.some(([u, v]) => u === Math.round(x) && v === Math.round(y)) ? { what: visit.what, places: on } : null;
    },
    /** The tiles (their places in the map) where a flag stands. */
    setFlags(list) { flags = new Set(list); },
  };
  return me;
}
