// The map on a screen, the board's and the phones' alike: the land's tiles, banners and the tile being tried, seen by one
// camera. Every change of where the map lies (moving, turning, shrinking, scrolling, a jump by the small map) is a new goal
// for that camera, which goes there in one motion and keeps its speed when the goal changes on the way. Everything on the
// map hangs in the same picture, so nothing slips against the land.
import { esc, localFrame } from "/shared/board-kit.js";
import { life } from "./life.js";
import { pictures } from "./paint.js";
import { anchors, place, tileUrl, warp } from "./shape.js";
import { studio } from "./studio.js";
import { borders } from "./borders.js";
import { clouds, sheets } from "./flat.js";
import { carry } from "./carry.js";
import { complete, landOf, rimOf } from "./finale.js";
import { bounds, RIM } from "./fit.js";
import { TILES } from "./tiles.js";

/** A tile's size in the map's own pixels: the largest it is ever shown, so it is only ever made smaller. */
export const UNIT = 150;
/** How long a tile flies from the hand to its place (ms). */
export const FLIGHT = 750;
const SPEED = 7.5; // how briskly the camera follows (1/s)
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const key = (x, y) => `${x},${y}`;
const xy = (tile) => tile.split(",").map(Number);
const div = (cls, parent) => { const e = document.createElement("div"); e.className = cls; parent?.appendChild(e); return e; };

/** Where a part's banner stands on the map, in tiles: the tile's middle is its x, y. */
export function spotOf(map, tile, part) {
  const t = map.find((q) => key(q.x, q.y) === tile);
  return warp(place(t, anchors(t.id)[part]));
}
export const banner = (color) => `<svg viewBox="0 0 40 54" aria-hidden="true"><ellipse cx="13" cy="50" rx="10" ry="3.4" fill="#000" opacity=".4"/><path d="M11 50V4" stroke="#3a2a1a" stroke-width="4" stroke-linecap="round"/><path d="M11 50V4" stroke="#caa56a" stroke-width="1.8" stroke-linecap="round"/><path d="M13 6h24l-7 8 7 9H13z" fill="${esc(color)}" stroke="#1d140c" stroke-width="2" stroke-linejoin="round"/><circle cx="11" cy="4" r="3.2" fill="#f1cf7a" stroke="#1d140c" stroke-width="1.2"/></svg>`;

/**
 * @param {HTMLElement} host   the window onto the map; it clips
 * @param {{ onPlace?: (x: number, y: number) => void, color: (seat: number) => string, onLook?: () => void, miniHost?: HTMLElement }} o  miniHost: where the small map stands, if not on
 *   the map; free: see clampGoal; hand: from where a tile flies that nobody was seen trying; layer: what a carried tile moves over; calm: pictures and mist change at once, without a fade (the phones); onGrab(what, element): what a finger on the tile being tried ("aim") or
 *   just laid ("last") would carry, or null; onHold(on): a tile is being carried, or no longer
 */
export function mapView(host, o) {
  host.classList.add("cq-window");
  // From below: the water, the tiles, what moves over them, then the places, the tile being tried and the letters.
  const waterEl = div("cq-water", host), ground = div("cq-ground", host), tilesEl = div("cq-tiles", ground), lifeEl = div("cq-above", host), world = div("cq-world", host), placesEl = div("cq-places", world), glowEl = div("cq-glows", world), aimEl = div("cq-aim", world), marksEl = div("cq-marks", world), over = div("cq-flags", o.layer ?? host), flags = div("cq-flagworld", over), bannersEl = div("cq-banners", flags), skyEl = div("cq-sky", over), words = div("cq-flagworld", over), toldEl = div("cq-told", words), overEl = div("cq-over", words);
  // Banners and points lie in a window of their own over everything, also over a tile being carried or tried; the large
  // guests in the air fly between them, over the flags and under what is told (E-326).
  const mini = div("cq-mini", o.miniHost ?? host);
  mini.hidden = true;
  const tiles = new Map(), banners = new Map();
  let phaseNow = "", mistFor = "", filled = [], growing = 0, open = null, tone = 1, telling = 0, laidNow = "", map = [], land = { x0: 0, y0: 0, x1: 0, y1: 0 }, wantMini = false;

  // ---------- the scene ----------
  // The painter works beside the page and sends each tile's picture when it is ready; until then the tile shows as it was
  // in the hand. On the board the water moves (life.js), on a phone it is painted.
  let live = null, crew = null, scene = null, hold = 0, tooSlow = false;
  const arrived = new Set();
  /** @param {{ plain?: boolean, life?: boolean, calm?: boolean, res?: number, detail?: number, sharp?: number }} s  plain: the tiles as they were in the hand */
  async function setScene(s) {
    // A computer that was too slow for the moving sea keeps the painted one, until somebody chooses "A picture" and back.
    if (!s.life) tooSlow = false; else if (tooSlow) s = { ...s, life: false };
    if (JSON.stringify(s) === JSON.stringify(scene)) return;
    scene = s;
    crew?.close(); live?.destroy(); live = crew = null;
    if (s.plain) drift(phaseNow);
    if (s.plain) return void byHand((e) => e.querySelector("canvas") || e.matches(".cq-flat"));
    let alive = false;
    if (s.life) {
      try {
        const { atlas } = await pictures();
        if (scene !== s) return;
        live = life(waterEl, lifeEl, { sky: skyEl, atlas, sharp: s.sharp ?? 1, calm: s.calm, camera: () => ({ x: cam.x, y: cam.y, size: size(), angle: cam.a }), onFail: () => { tooSlow = true; scene = live = null; setScene(s); }, onSight: o.onSight, view: o.view });
        alive = !!live;
        if (alive) byHand((e) => e.matches(".cq-flat")); // the living sea shows through the tiles, not through pictures of many
        live?.setTone(tone);
        live?.setFlags([...banners.values()].filter((b) => !b.gone).map((b) => b.tile));
        if (open) live?.spread(open.x, open.y, open.far, 0.5);
      } catch { /* without the pictures the tiles stay as they were in the hand */ }
    }
    if (scene !== s) return;
    crew = studio((m) => { if (crew && scene === s) show1(m); });
    crew.send({ options: { alive, res: s.res, detail: s.detail, edges: s.edges !== false } });
    if (map.length) { send(); drift(phaseNow); }
  }
  /** Tiles as they were in the hand again, and nothing on the larger pictures. */
  function byHand(which) {
    for (const t of [...map, ...filled]) { const e = tiles.get(key(t.x, t.y)); if (e && which(e)) { e.classList.remove("cq-flat"); e.replaceChildren(handPicture(t)); } }
    flat.remove();
  }
  function handPicture(t) {
    const pic = new Image();
    pic.src = tileUrl(t.id); pic.alt = ""; pic.draggable = false; pic.style.transform = `rotate(${t.turn * 90}deg)`;
    return pic;
  }
  /** A tile's picture has come: it fades in over what was there. */
  function show1({ key: k, picture, plan, depths }) {
    const wait = hold - performance.now();
    if (wait > 0) return void setTimeout(() => crew && show1({ key: k, picture, plan, depths }), wait);
    const e = tiles.get(k);
    if (!e) return void picture.close?.();
    const c = document.createElement("canvas"), old = [...e.children];
    c.width = picture.width; c.height = picture.height;
    c.getContext("2d").drawImage(picture, 0, 0);
    picture.close?.();
    e.appendChild(c);
    if (plan) live?.tile(k, plan, depths, arrived.has(k));
    const shown = () => { old.forEach((x) => x.remove()); ready.add(c); settle(k); };
    if (still() || o.calm) shown();
    else c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" }).finished.then(shown, () => {});
  }
  // Where nothing moves in the water, a tile that lies there becomes part of a larger picture (flat.js); only the
  // newest stays a tile of its own, as it may still be moved. Its element stays, for what glows round it.
  const flat = sheets(tilesEl, UNIT), ready = new WeakSet();
  function settle(k) {
    const e = tiles.get(k), c = e?.lastElementChild;
    if (live || scene?.plain || !c || !ready.has(c) || e.matches(".cq-last")) return;
    flat.put(...xy(k), c);
    e.replaceChildren(); c.width = c.height = 0;
    e.classList.add("cq-flat");
  }

  // ---------- the camera ----------
  const cam = { x: 0, y: 0, z: 0, a: 0 }, goal = { ...cam }, speed = { x: 0, y: 0, z: 0, a: 0 }; // z: the size's logarithm, a: degrees
  let frame = 0, last = 0, placed = false, waiting = [];
  const size = (c = cam) => UNIT * Math.exp(c.z);
  const set = {};
  /** A property of the map's layers, written only when it changes: everything that stands on the map depends on it. */
  const tellAll = (name, value) => { if (set[name] !== value) { set[name] = value; for (const e of [ground, world, flags, words]) e.style.setProperty(name, value); } };
  function paint() {
    const w = host.clientWidth, h = host.clientHeight, k = Math.exp(cam.z), where = o.layer ? { left: `${host.offsetLeft}px`, top: `${host.offsetTop}px`, width: `${w}px`, height: `${h}px` } : null;
    const lies = `translate(${w / 2}px, ${h / 2}px) rotate(${cam.a}deg) scale(${k}) translate(${-cam.x * UNIT}px, ${-cam.y * UNIT}px)`;
    for (const e of [ground, world, flags, words]) e.style.transform = lies;
    tellAll("--up", `${-cam.a}deg`);
    tellAll("--b", String(Math.max(1, 30 / (44 * k)))); // banners never get smaller than a finger can tell apart
    tellAll("--bm", String(Math.max(1, 26 / (38 * k))));
    if (where) Object.assign(over.style, where);
    if (live && w) live.draw();
    paintMini(w, h);
    o.onLook?.();
  }
  function step(now) {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    let rest = true;
    for (const c of ["x", "y", "z", "a"]) {
      const unit = c === "a" ? 0.05 : c === "z" ? 0.001 : 0.002;
      // A critically damped spring, in small steps: no overshoot, no jolt when the goal moves.
      for (let i = 0; i < 4; i++) {
        speed[c] += (SPEED * SPEED * (goal[c] - cam[c]) - 2 * SPEED * speed[c]) * (dt / 4);
        cam[c] += speed[c] * (dt / 4);
      }
      if (Math.abs(goal[c] - cam[c]) > unit || Math.abs(speed[c]) > unit * 8) rest = false;
    }
    if (rest) {
      Object.assign(cam, goal);
      for (const c in speed) speed[c] = 0;
    }
    paint();
    frame = rest ? 0 : requestAnimationFrame(step);
    host.classList.toggle("cq-moving", !!frame);
    if (!frame) { for (const f of waiting) f(); waiting = []; }
  }
  function go(instant) {
    clampGoal();
    if (instant || !placed || still()) {
      placed = true;
      Object.assign(cam, goal);
      for (const c in speed) speed[c] = 0;
      paint();
      return;
    }
    if (!frame) { last = performance.now(); host.classList.add("cq-moving"); frame = requestAnimationFrame(step); }
  }
  /** Half of what the window shows, in tiles along the map's own axes. */
  function half(c = goal) {
    const s = size(c), turned = Math.round(c.a / 90) % 2 !== 0, w = host.clientWidth / 2 / s, h = host.clientHeight / 2 / s;
    return turned ? [h, w] : [w, h];
  }
  /** The window stays over the land: in the middle where all of it fits, else never past the places round it. With `free` (phones)
   *  every tile can come to the middle, clear of the small map. */
  function clampGoal() {
    if (o.free && !fits()) {
      goal.x = Math.min(land.x1 + 1, Math.max(land.x0 - 1, goal.x));
      goal.y = Math.min(land.y1 + 1, Math.max(land.y0 - 1, goal.y));
      return;
    }
    const [hw, hh] = half(), rim = 0.5 + RIM / 2, lo = [land.x0 - rim, land.y0 - rim], hi = [land.x1 + rim, land.y1 + rim];
    const keep = (v, a, b, r) => (b - a <= 2 * r ? (a + b) / 2 : Math.min(b - r, Math.max(a + r, v)));
    goal.x = keep(goal.x, lo[0], hi[0], hw);
    goal.y = keep(goal.y, lo[1], hi[1], hh);
  }
  const fits = () => { const [hw, hh] = half(); return land.x1 - land.x0 + 1 + RIM <= 2 * hw + 0.02 && land.y1 - land.y0 + 1 + RIM <= 2 * hh + 0.02; };

  function onView(x, y, aimed = false) {
    const c = aimed ? goal : cam, s = size(c), r = (c.a * Math.PI) / 180, dx = (x - c.x) * s, dy = (y - c.y) * s;
    return { x: host.clientWidth / 2 + dx * Math.cos(r) - dy * Math.sin(r), y: host.clientHeight / 2 + dx * Math.sin(r) + dy * Math.cos(r), size: s };
  }
  /** A way on the screen as a way on the map, in tiles. */
  const onMap = (x, y) => { const r = (-cam.a * Math.PI) / 180, s = size(); return [(x * Math.cos(r) - y * Math.sin(r)) / s, (x * Math.sin(r) + y * Math.cos(r)) / s]; };

  // ---------- a finger moves the map, or carries the tile ----------
  let drag = null, moved = false, held = false;
  const side = {
    host, layer: o.layer ?? host, size: () => size(), angle: () => cam.a, onView,
    under(p) { const [x, y] = onMap(p.x, p.y); return [cam.x + x, cam.y + y]; },
    /** How far p is into the window's rim, or null: there a carried tile draws the land along. */
    rim(p) {
      if (fits()) return null;
      const s = size(), by = (v, r) => Math.sign(v) * Math.max(0, Math.abs(v) - (r - 0.5 * s)), dx = by(p.x, host.clientWidth / 2), dy = by(p.y, host.clientHeight / 2);
      return (dx || dy) && Math.abs(dx) < 1.5 * s && Math.abs(dy) < 1.5 * s ? { x: dx, y: dy } : null;
    },
    push(way, dt) {
      const [x, y] = onMap(way.x, way.y);
      goal.x += x * dt * 9; goal.y += y * dt * 9;
      go();
    },
    hold(on) { held = on; moved = on; world.classList.toggle("cq-held", on); o.onHold?.(on); },
    tapped() { moved = false; },
  };
  host.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || drag || held || mini.contains(e.target)) return;
    moved = false;
    // A letter for a banner lies on the tile just laid: a tap means the letter, a drag the tile.
    const what = e.target.closest(".cq-aim") ? "aim" : e.target.closest(".cq-last, .cq-mark:not(.cq-mark-home)") ? "last" : "", thing = what && o.onGrab?.(what, tilesEl.querySelector(".cq-last"));
    if (thing) return carry(e, side, thing);
    drag = { id: e.pointerId, px: e.clientX, py: e.clientY, x: goal.x, y: goal.y, frame: localFrame(host), seen: [] };
  });
  host.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag.frame(e.clientX - drag.px, e.clientY - drag.py);
    if (!moved && Math.hypot(d.x, d.y) < 10) return;
    if (!moved) {
      moved = true;
      if (fits()) return void (drag = null); // nothing to move: all of it shows
      host.setPointerCapture?.(e.pointerId);
      Object.assign(drag, { x: cam.x, y: cam.y, px: e.clientX, py: e.clientY });
      return;
    }
    const r = (-cam.a * Math.PI) / 180, s = size();
    goal.x = drag.x - (d.x * Math.cos(r) - d.y * Math.sin(r)) / s;
    goal.y = drag.y - (d.x * Math.sin(r) + d.y * Math.cos(r)) / s;
    drag.seen.push({ t: e.timeStamp, x: goal.x, y: goal.y });
    if (drag.seen.length > 5) drag.seen.shift();
    clampGoal();
    // Under the finger at once; turning or shrinking still under way goes on.
    cam.x = goal.x; cam.y = goal.y; speed.x = speed.y = 0;
    paint();
  });
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const s = drag.seen, a = s[0], b = s.at(-1);
    drag = null;
    if (!moved || !b || e.timeStamp - b.t > 80 || b.t === a.t) return;
    speed.x = ((b.x - a.x) / (b.t - a.t)) * 1000; speed.y = ((b.y - a.y) / (b.t - a.t)) * 1000; // it glides on
    goal.x += speed.x * 0.28; goal.y += speed.y * 0.28;
    go();
  };
  host.addEventListener("pointerup", up);
  host.addEventListener("pointercancel", up);
  host.addEventListener("click", (e) => moved && (e.stopPropagation(), (moved = false)), true);
  placesEl.addEventListener("click", (e) => { const p = e.target.closest("[data-at]"); if (p) o.onPlace?.(...xy(p.dataset.at)); });
  aimEl.addEventListener("click", () => aim && o.onPlace?.(aim.x, aim.y));
  // A tap on a laid tile asks what it is.
  host.addEventListener("click", (e) => {
    if (held || e.target.closest(".cq-place, .cq-aim, .cq-mark, .cq-mini")) return;
    const r = host.getBoundingClientRect(), p = localFrame(host)(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2), [x, y] = side.under(p), t = map.find((q) => q.x === Math.round(x) && q.y === Math.round(y));
    t || added(Math.round(x), Math.round(y)) ? o.onTile?.(Math.round(x), Math.round(y), [x, y]) : o.onTile?.(null, null, [x, y]);
  });

  // ---------- the small map ----------
  let miniBox = null, picked = null;
  /** Only the flags of this player and what they hold, on a larger small map; null: as always. @param {{ seat: number, color: string, tiles: Set<string> } | null} p */
  function pick(p) { if (p === picked) return; picked = p; mini.classList.toggle("cq-mini-big", !!p); if (map.length) { drawMini(); paintMini(host.clientWidth, host.clientHeight); } }
  function drawMini() {
    const w = land.x1 - land.x0 + 3, h = land.y1 - land.y0 + 3, n = Math.max(w, h), cx = (land.x0 + land.x1) / 2, cy = (land.y0 + land.y1) / 2;
    miniBox = { n, cx, cy };
    const tint = (t) => { const p = TILES.get(t.id).parts, has = (k) => p.some((q) => q.kind === k); return TILES.get(t.id).tower ? "#e8604c" : has("town") ? "#6fae4e" : has("road") ? "#c9995f" : has("river") ? "#1d5f8c" : "#46a9bd"; };
    mini.innerHTML = `<svg viewBox="${-n / 2} ${-n / 2} ${n} ${n}" role="button" aria-label="Small map: tap to look there"><g class="cq-mini-land"><g transform="translate(${-cx} ${-cy})">${map.map((t) => `<rect x="${t.x - 0.46}" y="${t.y - 0.46}" width=".92" height=".92" rx=".1" fill="${picked?.tiles.has(key(t.x, t.y)) ? esc(picked.color) : tint(t)}"${picked ? ` opacity="${picked.tiles.has(key(t.x, t.y)) ? 0.6 : 0.35}"` : ""}/>`).join("")}${[...banners.values()].filter((b) => !b.gone && (!picked || b.seat === picked.seat)).map((b) => `<circle${picked ? ' class="cq-mini-flag"' : ""} cx="${b.x}" cy="${b.y}" r="${picked ? 0.46 : 0.3}" fill="${esc(b.color)}" stroke="#14100a" stroke-width="${picked ? 0.18 : 0.09}"/>`).join("")}<rect class="cq-mini-look" rx=".2"/></g></g></svg>`;
  }
  function paintMini(w, h) {
    const show = wantMini && !fits();
    if (show !== !mini.hidden) mini.hidden = !show;
    if (!show || !miniBox) return;
    mini.querySelector(".cq-mini-land").setAttribute("transform", `rotate(${cam.a})`);
    const look = mini.querySelector(".cq-mini-look"), s = size(), W = w / s, H = h / s;
    look.setAttribute("x", cam.x - W / 2); look.setAttribute("y", cam.y - H / 2); look.setAttribute("width", W); look.setAttribute("height", H);
    look.setAttribute("transform", `rotate(${-cam.a} ${cam.x} ${cam.y})`);
  }
  const jump = (e) => {
    const svg = mini.querySelector("svg"), g = svg.querySelector(".cq-mini-land > g"), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(g.getScreenCTM().inverse());
    goal.x = p.x; goal.y = p.y;
    go();
    return [p.x, p.y];
  };
  mini.addEventListener("pointerdown", (e) => { e.stopPropagation(); mini.setPointerCapture?.(e.pointerId);
    const [x, y] = jump(e);
    // One of the flags shown: there, and what it holds.
    const far = (b) => Math.hypot(b.x - x, b.y - y), b = picked && [...banners.values()].filter((q) => !q.gone && q.seat === picked.seat).sort((p, q) => far(p) - far(q))[0];
    if (b && far(b) < 1.3) { goal.x = b.x; goal.y = b.y; go(); rest().then(() => o.onTile?.(...xy(b.tile), [b.x, b.y])); }
  });
  mini.addEventListener("pointermove", (e) => e.buttons && jump(e));

  // ---------- what lies on the land ----------
  let offered = null, shownView = null, aim = null, aimTurn = 0, aimId = null;
  const at = (e, x, y) => { e.style.left = `${x * UNIT}px`; e.style.top = `${y * UNIT}px`; };
  function show(v, { mine = false, fresh = false } = {}) {
    map = v.map;
    shownView = [v, mine];
    land = bounds(v.map);
    const had = tiles.size, now = new Set();
    for (const t of v.map) {
      const k = key(t.x, t.y);
      now.add(k);
      if (tiles.has(k)) continue;
      const img = div("cq-tile", tilesEl);
      img.appendChild(handPicture(t));
      at(img, t.x, t.y);
      if (had && fresh) arrived.add(k);
      if (had && fresh && !still()) {
        if (aim && aim.x === t.x && aim.y === t.y) img.classList.add("cq-set"); // everyone saw it there
        else if (o.hand) { fly(t, img); hold = performance.now() + FLIGHT; }
        else { img.classList.add("cq-drop"); setTimeout(() => pulse(img), 500); }
      }
      tiles.set(k, img);
    }
    if (v.phase !== "over") { filled = []; clearTimeout(growing); growing = 0; if (open) { open = null; live?.spread(0, 0, 0, 1); farEl.classList.remove("cq-open"); } }
    for (const t of filled) now.add(key(t.x, t.y));
    for (const [k, e] of tiles) if (!now.has(k)) { e.remove(); tiles.delete(k); arrived.delete(k); if (e.matches(".cq-flat")) flat.clear(...xy(k)); }
    const lies = v.map.map((t) => `${t.x},${t.y},${t.id},${t.turn}`).join(" ");
    if (lies !== laidNow) { laidNow = lies; send(); warm(); }
    if (phaseNow !== v.phase || mistFor !== lies) { phaseNow = v.phase; mistFor = lies; drift(v.phase); }
    const lastTile = v.map.at(-1);
    for (const [k, e] of tiles) e.classList.toggle("cq-last", v.map.length > 1 && k === key(lastTile.x, lastTile.y));
    for (const k of tiles.keys()) settle(k); // the one before

    // The places where the tile fits, for whoever moves here.
    const want = v.phase === "lay" ? (offered ?? v.places) : [], sig = `${mine}|${want.map((p) => key(p.x, p.y)).join(" ")}`;
    if (placesEl.dataset.sig !== sig) {
      placesEl.dataset.sig = sig;
      placesEl.classList.toggle("cq-mine", mine);
      placesEl.innerHTML = want.map((p) => `<div class="cq-place" data-at="${p.x},${p.y}" style="left:${p.x * UNIT}px;top:${p.y * UNIT}px"></div>`).join("");
    }
    // The tile where it is tried: it slides and turns there, always the short way round.
    if (v.aim && v.tile) {
      const news = !aim || aimId !== v.tile;
      if (news) { aimEl.innerHTML = `<img src="${tileUrl(v.tile)}" alt="" draggable="false">`; aimTurn = v.aim.turn; aimId = v.tile; aimEl.classList.add("cq-now"); }
      aimTurn += ((v.aim.turn - aimTurn) % 4 + 6) % 4 - 2;
      at(aimEl, v.aim.x, v.aim.y);
      aimEl.style.setProperty("--turn", `${aimTurn * 90}deg`);
      if (news) { void aimEl.offsetWidth; aimEl.classList.remove("cq-now"); }
      aimEl.hidden = false;
    } else { aimEl.hidden = true; aimId = null; }
    aim = v.aim;

    live?.setFlags(v.banners.map((b) => b.tile));
    const stand = new Set();
    for (const b of v.banners) {
      const k = `${b.seat}|${b.tile}|${b.part}`;
      stand.add(k);
      const color = o.color(b.seat), had = banners.get(k);
      if (had && !had.gone) { if (had.color !== color) { had.color = color; had.el.innerHTML = banner(color); had.el.style.setProperty("--c", color); } continue; }
      had?.el.remove();
      const el = div("cq-banner", bannersEl), [x, y] = spotOf(v.map, b.tile, b.part);
      el.innerHTML = banner(color);
      if (b.part === "tower") { el.classList.add("cq-keeper"); el.style.setProperty("--c", color); }
      at(el, x, y);
      if (fresh && !still()) el.classList.add("cq-raise");
      banners.set(k, { el, x, y, color, seat: b.seat, tile: b.tile });
    }
    for (const [k, b] of banners) {
      if (stand.has(k) || b.gone) continue;
      b.gone = true;
      b.el.classList.add("cq-home");
      setTimeout(() => { b.el.remove(); if (banners.get(k) === b) banners.delete(k); }, fresh && !still() ? 1100 : 0);
    }
    drawMini();
  }
  /** A ring that flares up twice round a tile. */
  function pulse(e) {
    e.classList.remove("cq-shown"); void e.offsetWidth; e.classList.add("cq-shown");
    setTimeout(() => e.classList.remove("cq-shown"), 1900);
  }
  /** A tile nobody was seen trying (an AI player's): it goes from the hand to its place, wherever that moves meanwhile. */
  function fly(t, e) {
    const img = new Image(), frame = localFrame(o.layer), mid = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    img.src = tileUrl(t.id); img.alt = ""; img.className = "cq-carried";
    const away = (el) => { const [x, y] = mid(el), [lx, ly] = mid(o.layer); return frame(x - lx, y - ly); };
    const from = away(o.hand), began = performance.now(), turns = () => ((((cam.a + t.turn * 90) % 360) + 540) % 360) - 180;
    e.style.visibility = "hidden";
    const move = (now) => {
      const p = Math.min(1, (now - began) / FLIGHT), k = p * p * (3 - 2 * p), m = away(host), v = onView(t.x, t.y), s = o.hand.clientWidth / UNIT;
      const x = m.x + v.x - host.clientWidth / 2, y = m.y + v.y - host.clientHeight / 2;
      img.style.transform = `translate(${from.x + (x - from.x) * k}px, ${from.y + (y - from.y) * k}px) rotate(${turns() * k}deg) scale(${s + (v.size / UNIT - s) * k + 0.25 * Math.sin(Math.PI * p)})`;
      if (p < 1 && e.isConnected) return void requestAnimationFrame(move);
      img.remove();
      e.style.visibility = "";
      if (e.isConnected) pulse(e);
    };
    move(began);
    o.layer.appendChild(img);
  }
  // ---------- mist over the places round the land ----------
  const farEl = div("cq-far", ground); // the open water where it is painted
  tilesEl.before(farEl);
  const mistEl = div("cq-mist", ground);
  tilesEl.before(mistEl);
  let misty = [];
  function drift(phase) {
    const near = new Map();
    if (phase !== "over" && scene?.mist !== false) for (const t of map) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const k = key(t.x + dx, t.y + dy), far = Math.abs(dx) + Math.abs(dy), thick = far === 1 ? 1 : far === 2 ? 0.55 : 0;
      if (thick && !tiles.has(k)) near.set(k, Math.max(near.get(k) ?? 0, thick));
    }
    misty = [...near].map(([k, thick]) => [...xy(k), thick]);
    showMist();
  }
  /** The living layers draw it, or soft clouds that stand still, on one picture that gives way to the next. */
  let mist = null, cloudsFor = "";
  function showMist() {
    live?.setMist(misty);
    const want = live ? [] : misty, sig = want.length ? `${tone} ${want.join(" ")}` : "";
    if (sig === cloudsFor) return;
    cloudsFor = sig;
    const old = mist;
    mist = want.length ? clouds(mistEl, UNIT, want, 0.68 + 0.32 * tone) : null;
    if (still() || o.calm) return void old?.remove();
    mist?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
    old?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: "forwards" }).finished.then(() => old.remove(), () => old.remove());
  }
  /** Everything that is to be painted: the land, and at the end what grows round it. */
  function send() { const all = [...map, ...filled]; live?.setMap(all); crew?.send({ map: all, from: [goal.x, goal.y] }); }
  /** The end, once: the sea grows over the holes and round the land, and open water spreads beyond, farther than the window
   *  shows however it is turned; after `wait` ms. */
  let closing = { of: "", tiles: [], land: null };
  /** What closes the land at the end (finale.js), and how far all of it reaches then. */
  function close(quarter) {
    if (closing.of !== laidNow) { const tiles = complete(map, 3.3, rimOf(map, quarter)); closing = { of: laidNow, tiles, land: landOf(map, tiles) }; }
    return closing.land;
  }
  const added = (x, y) => filled.some((t) => t.x === x && t.y === y);
  function finale(wait = 0, quarter = 0) {
    if (growing) return;
    growing = setTimeout(() => {
      if (scene?.plain) return;
      open = { x: goal.x, y: goal.y, far: Math.hypot(host.clientWidth, host.clientHeight) / 2 / size(goal) + 6 };
      live?.spread(open.x, open.y, open.far, 3);
      at(farEl, open.x, open.y);
      farEl.style.setProperty("--far", `${(open.far + 30) * UNIT}px`);
      farEl.classList.add("cq-open");
      close(quarter);
      const more = closing.tiles;
      filled = more;
      warm();
      for (const t of more) { const k = key(t.x, t.y), e = div("cq-tile cq-fill", tilesEl); at(e, t.x, t.y); tiles.set(k, e); arrived.add(k); }
      send();
    }, wait);
  }
  /**
   * Shows places again: their tiles glow, the flags that stood there rise, and their points stand beside them.
   * @param {{ seat: number, tiles?: string[], flags?: { seat: number, tile: string, part: number | "tower" }[], tile?: string, points?: number }[]} list  lines of the story; empty: nothing
   *   (each, per: tiles, and what to write on each of them)
   * @param {{ ms?: number, follow?: boolean, points?: boolean }} how  ms: how long (0: until the next call); follow: go there if it doesn't show
   */
  let lines = null, linesFor = "", warming = 0;
  function linesNow() {
    const sig = `${map.map((t) => `${t.x},${t.y}${t.id}${t.turn}`).join()}|${filled.length}`;
    lines ??= borders();
    if (linesFor !== sig) { lines.setMap(map, filled); linesFor = sig; }
    return lines;
  }
  /** A new tile changes the borders round it: they are worked out a tile at a time while nothing moves, so that a tap shows them at once. */
  function warm(wait = 1500) {
    clearTimeout(warming);
    warming = setTimeout(() => { if (scene?.plain || !map.length) return; if (frame) return warm(300); if (linesNow().warm()) warm(60); }, wait);
  }
  /** The exact border of the place a line is about (borders.js); null: its tiles are framed, as what a lighthouse sees is whole tiles. */
  function borderOf(p) {
    if (scene?.plain) return null; // each tile as it was in the hand: the coasts don't run on
    const spot = "place" in p ? p.place : p.flags?.find((f) => f.part !== "tower" && map.some((t) => key(t.x, t.y) === f.tile));
    if (!spot || p.source === "tower") return null;
    return linesNow().border(spot, { within: p.tiles, unit: UNIT });
  }
  function tell(list, { ms = 4200, follow = true, points: worth = false } = {}) {
    clearTimeout(telling);
    glowEl.innerHTML = list.map((p) => {
      const line = borderOf(p);
      if (line) return `<svg class="cq-border" style="--c:${p.seat < 0 ? "#ffe9a8" : esc(o.color(p.seat))}" aria-hidden="true"><path d="${line.line}"/></svg>${line.open && phaseNow !== "over" ? `<svg class="cq-border cq-open-end" style="--c:${p.seat < 0 ? "#ffe9a8" : esc(o.color(p.seat))}" aria-hidden="true"><path d="${line.open}"/></svg><svg class="cq-border cq-open-end cq-open-white" aria-hidden="true"><path d="${line.open}"/></svg>` : ""}`;
      const here = new Set(p.tiles ?? [p.tile]);
      return [...here].map((k) => { const [x, y] = xy(k), side = (dx, dy) => (here.has(key(x + dx, y + dy)) ? 0 : 1); return `<i style="left:${x * UNIT}px;top:${y * UNIT}px;--c:${p.seat < 0 ? "#ffe9a8" : esc(o.color(p.seat))};border-width:${[side(0, -1), side(1, 0), side(0, 1), side(-1, 0)].map((s) => `${s * 7}px`).join(" ")}"></i>`; }).join("");
    }).join("");
    glowEl.style.setProperty("--deep", list.length > 1 ? (scene?.plain ? "9%" : "20%") : "26%"); // many framed places lie over each other
    toldEl.replaceChildren();
    const near = [];
    for (const p of list) {
      for (const f of p.flags ?? []) {
        const k = `${f.seat}|${f.tile}|${f.part}`, stands = banners.get(k);
        if (!map.some((t) => key(t.x, t.y) === f.tile) || (stands && !stands.gone)) continue;
        const el = div("cq-banner cq-ghost", toldEl), [x, y] = spotOf(map, f.tile, f.part);
        el.innerHTML = banner(o.color(f.seat));
        at(el, x, y);
      }
      if (worth && p.points) {
        const f = p.flags?.find((q) => q.seat === p.seat), [x, y] = f ? spotOf(map, f.tile, f.part) : xy(p.tile), el = div("cq-worth", toldEl);
        // Points for several places on one tile stand one below the other.
        const row = near.filter((q) => Math.hypot(q[0] - x, q[1] - y) < 0.3).length;
        near.push([x, y]);
        el.textContent = `+${p.points}`;
        el.style.setProperty("--c", o.color(p.seat)); el.style.setProperty("--row", String(row));
        at(el, x, y);
      }
      // What each tile adds, so that nobody has to count.
      for (const k of p.each ?? []) { const el = div("cq-worth cq-each", toldEl); el.textContent = p.per; el.style.setProperty("--c", o.color(p.seat)); at(el, ...xy(k)); }
    }
    host.classList.toggle("cq-telling", list.length > 0);
    if (follow && list.length === 1 && !fits()) {
      const b = bounds((list[0].tiles ?? [list[0].tile]).map((k) => { const [x, y] = xy(k); return { x, y }; })), [hw, hh] = half();
      // All of it if it can show, else the tile it is about.
      const whole = b.x1 - b.x0 + 1 <= 2 * hw && b.y1 - b.y0 + 1 <= 2 * hh, [tx, ty] = xy(list[0].tile), x = whole ? (b.x0 + b.x1) / 2 : tx, y = whole ? (b.y0 + b.y1) / 2 : ty;
      const shows = whole ? b.x0 - 0.5 >= goal.x - hw && b.x1 + 0.5 <= goal.x + hw && b.y0 - 0.5 >= goal.y - hh && b.y1 + 0.5 <= goal.y + hh : Math.abs(tx - goal.x) < hw - 0.6 && Math.abs(ty - goal.y) < hh - 0.6;
      if (!shows) { goal.x = x; goal.y = y; go(); }
    }
    if (list.length && ms) telling = setTimeout(() => tell([]), ms);
  }
  /** Letters on the parts of the tile just laid where a banner may go. */
  function marks(all) {
    // Those on lighthouses with a flag to take back stand under the flag, in the player's colour.
    const list = all.filter((m) => !m.home), homes = all.filter((m) => m.home);
    const at = list.map((m) => spotOf(map, m.tile, m.part)), apart = 0.31 * Math.max(1, 26 / (38 * Math.exp(goal.z)));
    // On small tiles they make room for each other, towards the tile's rim, so that its picture still shows. The letter of a
    // bridge that runs through stays in its middle (E-307): beside it, it would look like one of the waters'.
    const through = list.map((m) => { const t = map.find((q) => key(q.x, q.y) === m.tile), p = TILES.get(t.id).parts[m.part]; return p?.kind === "road" && p.slots.length === 2; });
    if (list.length > 2) list.forEach((m, i) => { if (through[i]) return; const [x, y] = xy(m.tile), dx = at[i][0] - x, dy = at[i][1] - y, d = Math.hypot(dx, dy); if (d > 0.12) { at[i][0] = x + (dx / d) * 0.42; at[i][1] = y + (dy / d) * 0.42; } });
    for (let n = 0; n < 12; n++) for (const a of at) for (const b of at) {
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
      if (a === b || d >= apart) continue;
      const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [1, 0], stays = through[at.indexOf(a)] ? 0 : through[at.indexOf(b)] ? 1 : 0.5, k = (apart - d) * stays, l = (apart - d) * (1 - stays);
      a[0] -= ux * k; a[1] -= uy * k; b[0] += ux * l; b[1] += uy * l;
    }
    const html = list.map((m, i) => { const [x, y] = at[i]; return `<button type="button" class="cq-mark" data-mark="${m.part}" style="left:${x * UNIT}px;top:${y * UNIT}px">${m.letter}</button>`; }).join("") + homes.map((m) => { const [x, y] = spotOf(map, m.tile, "tower"); return `<button type="button" class="cq-mark cq-mark-home" data-home="${m.tile}" style="left:${x * UNIT}px;top:${y * UNIT}px;--c:${esc(m.color)}">${m.letter}</button>`; }).join("");
    if (marksEl.dataset.html !== html) { marksEl.innerHTML = html; marksEl.dataset.html = html; }
  }
  /** Points rising over a tile; with a `note` under them they stay longer, to be read. */
  function points(tile, text, color, delay = 0, note = "") {
    const [x, y] = xy(tile), e = div("cq-points", overEl);
    e.textContent = text;
    if (note) { e.classList.add("cq-noted"); e.append(Object.assign(document.createElement("small"), { textContent: note })); }
    e.style.setProperty("--c", color);
    e.style.animationDelay = `${delay}ms`;
    at(e, x, y);
    setTimeout(() => e.remove(), delay + (note ? 3900 : 1900));
  }
  const rest = () => (frame ? new Promise((ok) => waiting.push(ok)) : Promise.resolve());
  const watch = new ResizeObserver(() => placed && go(true));
  watch.observe(host);

  return {
    /** Other places than the hand's, while another tile is carried; null: the hand's again. */
    offer(places) { offered = places; if (shownView) show(shownView[0], { mine: shownView[1] }); },
    show, marks, points, marksEl, tell,
    /** How bright the mist is, from 0 (dusk) to 1. */
    setTone(k) { tone = k; live?.setTone(k); showMist(); },
    /** Whether the tile being tried shows: not while it lies loose beside the map, though the table may not know yet. */
    hideAim: (on) => world.classList.toggle("cq-loosely", on),
    /** What the window shows of the land, and where the camera is going: for whatever has to keep clear of it. */
    lies: () => ({ x: goal.x, y: goal.y, size: size(goal), angle: goal.a, tiles: map, flags: [...banners.values()].filter((b) => !b.gone) }),
    /** Look at x, y (in tiles) with tiles of `size` px, the map turned by `angle` degrees. What is left out stays. */
    look({ x, y, size: s, angle, mini: m }, instant = false) {
      if (m !== undefined) wantMini = m;
      if (s) goal.z = Math.log(s / UNIT);
      if (angle !== undefined) goal.a = placed ? cam.a + ((((angle - cam.a) % 360) + 540) % 360) - 180 : angle; // the short way round
      if (x !== undefined) { goal.x = x; goal.y = y; }
      go(instant);
    },
    /** Move only if x, y is not inside the window by `r` tiles, or lies under the small map. */
    reach(x, y, r = 1.6) {
      const [hw, hh] = half(), p = onView(x, y, true);
      const under = !o.miniHost && wantMini && !fits() && p.x > host.clientWidth - 112 - p.size * 0.4 && p.y < 112 + p.size * 0.4;
      if (!under && Math.abs(x - goal.x) <= hw - r && Math.abs(y - goal.y) <= hh - r) return;
      goal.x = x; goal.y = y;
      go();
    },
    setScene, finale, close, added, pick, life: () => live,
    /** A finger moves the land or carries the tile. */
    busy: () => !!drag || held,
    held: () => held,
    carry: (e, thing) => !held && carry(e, side, thing),
    /** Where x, y is in the window now, in px; `aimed`: where it will be once the camera rests. */
    onScreen: onView,
    rest,
    destroy() { cancelAnimationFrame(frame); clearTimeout(growing); clearTimeout(telling); clearTimeout(warming); mini.remove(); over.remove(); crew?.close(); live?.destroy(); crew = live = null; flat.remove(); watch.disconnect(); for (const f of waiting) f(); },
  };
}
