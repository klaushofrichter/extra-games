// Nebula Express board (E-121, E-122). The star map (it never turns: home stars sit by their seats), lanes in their
// owners' colours, star names turned to the reader (facing any edge), the event and the forecast with the stars they
// name highlighted, the Spaceport, and the platform's seat plates with Smiles, credits, passengers, modules, the
// delivered aliens and a badge. Every round is shown as it happens: the orders flip up at every plate, then the
// companies' orders one after another (a liner flies each route, tolls fly as coins to the lanes' owners, the alien
// pops out with a chirp and its Smiles, new lanes are beamed in, lost claims fizzle), while the phones already choose
// the next round (whenIdle holds the AI players until the board has shown everything). A player may point at a star from
// the phone (Klaus, E-122): it pulses here in their colour. Art and sounds drop in by file name from assets/ (phase 2,
// design section 7); until a file exists the board draws its own plain stand-in.
// After Klaus's second game (E-127): a darker sky, the Donut Ring's outer swirl dimmed and turning at a third of the
// middle's (slower) speed, darker clusters; a trip pointed at from a phone shows its route, with a low hiss; a tap on a
// Spaceport passenger here shows its start and end for 2 s with an airport chime; the plates sit nearer the edges and
// the side panels with them.
// After his third game (E-128): the table chooses who goes first here (a tap on a plate picks, Start begins, as Copper
// Pipes' E-098), a marker on the first company's plate moves one seat clockwise every round; the orders are shown by
// kind (Fly, Recruit and Pass, Build, Refit); the left panel keeps a log of the last two rounds; a company's network
// lights up when its player taps the phone's banner, or anyone taps its plate here.
// E-129: taps on the event cards (the wormhole's arch with a drain, a star or a lane or a cluster lit) and on passengers'
// faces (plates, log) light their stars; a legend for the rings; a cheerful "whee-ding" when a passenger arrives
// (E-152); a passenger flung from a phone (the platform's sling) glides onto the board, can be dragged (it turns to read
// along the drag) and popped with a tap; a double tap on a plate opens that company's details in the middle of the board.
// E-133: a random first pick runs a light show round the plates (as Copper Pipes'); a flung passenger is the whole card,
// one at a time (the last one puffs away), and its flinger can take it back from the phone (intent hide).
import { esc, playerColor, remainingMs, ROT, seatPlates, svg, touchScroll, useStyles } from "/shared/board-kit.js";
import { slingBoard } from "/shared/sling.js";
import { MAPS } from "/games/nebula-express/assets/maps.js";
import { describeEvent, drawSteps, smoothPath, starInfo, homeText, eventStars, aiThinkShare, logEntries, logItemHTML, recruitText, kindGlyph, MODULE_INFO, platePositions, SIGHT_FILE, SPECIES_ABOUT, SPECIES_ID, SPECIES_INFO, starName, sunStars, isLastRound, endText, isFinished, laneName, lanesOf, playerName, assetUrl } from "/games/nebula-express/assets/shared.js";
import { cue, hum, loadSounds, voice } from "/games/nebula-express/assets/sounds.js";
import { ART } from "/games/nebula-express/assets/art.js";

const POINT_MS = 4000;
/** How long a Spaceport passenger tapped on the board shows its trip (Klaus, E-127). */
const SPOT_MS = 2000;
/** How long a company's network lights up (a banner tap on the phone, a plate tap here; Klaus, E-128). */
const NET_MS = 1200;
/** How long an event card's or a passenger's stars light up after a tap on the board (Klaus, E-129). */
const TAP_LIGHT_MS = 2000;
/** A plate's delivered row (E-144): the room it has and each face's size, in board pixels. */
const DOCK_W = 170, DOCK_ICON = 22;
/** The status box's heading while a kind of order is carried out (E-143); Pass goes with Recruit. */
const KIND_TITLE = { fly: "Flying", recruit: "Recruiting", pass: "Recruiting", build: "Building", refit: "Refitting" };
/** Two taps this close in time (ms) and place (px) are a double tap (Copper Pipes' E-103): a plate's details. */
const DOUBLE_TAP_MS = 300, DOUBLE_TAP_PX = 30;
/** How long a company's details take to open from its plate, and to close back into it. */
const DETAILS_MS = 900;
/**
 * A flung passenger card on the board (E-133): the whole card, a side panel's width and more. It lands near the middle,
 * a little toward the flinger (`near`), moved sideways by the fling's direction (up to `side` px), and kept inside the
 * open area between the side panels and the plates (`area`).
 */
const SHOWN = { w: 320, h: 460, near: 70, side: 320, area: { x0: 400, x1: 1520, y0: 180, y1: 900 } };
/**
 * The part of a map's sky that turns slowly (E-127; the Pinwheel Spiral's galaxy too, Klaus, E-138): its centre and
 * radius on the picture. Subtler (Klaus, E-143): the turning part is its own picture (scripts/nebula-swirls.py: the
 * outlines painted over, dimmed as the veil, the outer 20 % fading out), over a soft disc of the sky's colour (`bed`,
 * `sky`) that hides the still picture's swirl and outline under it.
 */
const SWIRL = { ring: { x: 960, y: 540, r: 262, bed: 290, sky: "#4548A6" }, spiral: { x: 960, y: 534, r: 450, bed: 235, sky: "#7D61A4" } };
/**
 * The second three maps' galaxies (E-153), in the map's own coordinates: each a picture of its own (scripts/nebula-swirls.py:
 * the sky keyed out, dimmed as the veil, see-through towards the rim), turning once in `s` seconds (less than 0:
 * the other way round). Twin Moons: two small ones turning opposite ways; Nebula Heart: a wide one and a core at
 * different speeds; Star Wheel: one big pinwheel over the hub; Trefoil Galaxy (E-180): a three-armed one over the hub
 * and a small one beside it, turning the other way.
 */
const GALAXIES = {
  twin: [{ pic: "swirl-twin-a", x: 700, y: 540, r: 210, s: 160 }, { pic: "swirl-twin-b", x: 1220, y: 540, r: 210, s: -160 }],
  heart: [{ pic: "swirl-heart", x: 960, y: 540, r: 430, s: 300 }, { pic: "swirl-heart-core", x: 960, y: 540, r: 200, s: 110 }],
  wheel: [{ pic: "swirl-wheel", x: 960, y: 540, r: 410, s: 240 }],
  trefoil: [{ pic: "swirl-trefoil", x: 978, y: 523, r: 300, s: 260 }, { pic: "swirl-trefoil-b", x: 1350, y: 545, r: 130, s: -130 }],
};
const LANE_MS = 380;
/** The round timer's gauge (Klaus, E-138): 24 segments on 300°, clockwise from the lower left (−150°) to the lower right. */
const GAUGE_SEGS = 24;
/** Its segments' outlines, worked out once (gaugeHTML marks which are lit). */
const GAUGE_PATHS = Array.from({ length: GAUGE_SEGS }, (_, i) => {
  const a0 = ((-150 + (i * 300) / GAUGE_SEGS + 1.6) * Math.PI) / 180, a1 = ((-150 + ((i + 1) * 300) / GAUGE_SEGS - 1.6) * Math.PI) / 180;
  const p = (r, a) => `${(50 + r * Math.sin(a)).toFixed(2)},${(50 - r * Math.cos(a)).toFixed(2)}`;
  return `M${p(46, a0)} A46,46 0 0 1 ${p(46, a1)} L${p(37, a1)} A37,37 0 0 0 ${p(37, a0)}Z`;
});
const KIND_FILE = { blue: "star-ice", yellow: "star-sun", red: "star-ember", green: "star-garden" };
const TINT_FILE = { "#FF7AC6": "pink", "#FFE45C": "lemon", "#5FE3C0": "mint", "#FF9F43": "tangerine", "#4FC3FF": "cyan", "#B79CFF": "lavender" };
/** The map is drawn a little smaller than its data about the board's middle, so every star and its name keeps 6 px
 * from the plates and the side panels in every layout and facing (tests/nebula-express-board.test.ts). */
export const MAP_SCALE = 0.94;
/** The side panels' box (board.css `.ne-panel`): the same in every facing, 220 wide and 800 high (Klaus, E-141): facing east or
 * west the content turns and lies along it. */
const PANEL = { w: 220, h: 800 };
/** A point on the board (the plates') in the map's own coordinates. */
const toMap = (p) => ({ x: 960 + (p.x - 960) / MAP_SCALE, y: 540 + (p.y - 540) / MAP_SCALE });

export function mount(root, ctx) {
  useStyles("/games/nebula-express/board.css");
  const asset = (p) => assetUrl(ctx, p);
  loadSounds(asset);
  root.innerHTML = `<div class="ne-root">
    <svg class="ne-svg" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs><radialGradient id="ne-donut"><stop offset=".42" stop-color="#1a1240"/><stop offset=".5" stop-color="#FF7AC6"/><stop offset=".75" stop-color="#FFE45C"/><stop offset="1" stop-color="#FF7AC6" stop-opacity="0"/></radialGradient>
      <radialGradient id="ne-core"><stop offset="0" stop-color="#FFF6E0"/><stop offset=".5" stop-color="#FFE45C" stop-opacity=".6"/><stop offset="1" stop-color="#FFE45C" stop-opacity="0"/></radialGradient>
      ${Object.entries(SWIRL).map(([k, w]) => `<radialGradient id="ne-swirlbed-${k}"><stop offset=".88" stop-color="${w.sky}"/><stop offset="1" stop-color="${w.sky}" stop-opacity="0"/></radialGradient>`).join("")}</defs>
      <g class="ne-backdrop"></g>
      <g class="ne-world" transform="translate(960 540) scale(${MAP_SCALE}) translate(-960 -540)"><g class="ne-bg"></g><g class="ne-lit"></g><g class="ne-fx-under"></g><g class="ne-lanes"></g><g class="ne-glow"></g><g class="ne-stars"></g><g class="ne-names"></g><g class="ne-anim"></g><g class="ne-fx"></g></g>
    </svg>
    <div class="ne-panel ne-left"><div class="ne-inner"></div></div>
    <div class="ne-panel ne-right"><div class="ne-inner"></div></div>
    <div class="ne-tokens"></div>
  </div>`;
  const box = root.querySelector(".ne-root");
  // After destroy (a game ended mid-show) a late animation step writes into a detached element, not into nothing.
  const $ = (s) => root.querySelector(s) ?? (gone ? document.createElement("div") : null);
  let view = null, info = null, drawnMap = null, rot = 0, gone = false;
  let showStandings = false; // the Spaceport box shows the standings instead of the passengers (Klaus, E-161)
  let endStandings = false; // at the end the box turns to the standings once by itself (Klaus, E-162)
  let now = "", nowKind = ""; // what the board is showing just now (the dispatch caption)
  const queue = [];
  let running = false;
  const idleWaiters = [];
  /** The board is still showing something: a round being played out, or the light show of who goes first. */
  const busy = () => running || queue.length > 0 || drawingNow;
  // ---------- AI players take 2 to 6 s to choose (Klaus, E-147) ----------
  // The platform lets an AI player move only once the board has shown everything (whenIdle), and each order locked in
  // is a new message the board shows: so after the round has opened (and been shown), the board answers only when the
  // next AI player's time has come. Each AI player of the round gets a time from 2 to 6 s after the round opened (a hash
  // of the round and the seat: no randomness, the same on every board and in a replay), spread over the span (the k-th
  // of n somewhere in its k-th n-th); whoever moves first takes the earliest time still open. With a time per round, the times shrink to stay well inside it (at most 40 % of it).
  // Simulations and tests without a board don't wait at all; a board's check may speed it up (THINK_SCALE_KEY).
  const THINK_SCALE_KEY = "nebula-express.ai-think-scale";
  let thinkRound = -1, thinkFrom = 0;
  const thinkScale = () => {
    try {
      const v = Number(localStorage.getItem(THINK_SCALE_KEY));
      return v > 0 && v <= 1 ? v : 1;
    } catch {
      return 1;
    }
  };
  function aiThink() {
    if (gone || !view || view.phase !== "orders") return undefined;
    const ais = view.companies.filter((c) => info?.players?.find((p) => p.seat === c.seat)?.kind === "ai");
    const open = ais.filter((c) => !c.locked);
    if (!open.length) return undefined;
    if (thinkRound !== view.round) ((thinkRound = view.round), (thinkFrom = Date.now()));
    const cap = view.roundMs > 0 ? 0.4 * view.roundMs : Infinity;
    const lo = Math.min(2000, cap / 3), hi = Math.min(6000, cap);
    // Spread over the span: the k-th of n AI players somewhere in the k-th n-th of it.
    const times = ais.map((c) => aiThinkShare(view.round, c.seat)).sort((a, b) => a - b).map((h, k, all) => lo + ((hi - lo) * (k + h)) / all.length);
    const next = times[ais.length - open.length] * thinkScale();
    const left = thinkFrom + next - Date.now();
    return left > 0 ? new Promise((r) => setTimeout(r, left)) : undefined;
  }

  /** Nothing more to show: whoever waits for the board (whenIdle) goes on. */
  const releaseIdle = () => {
    if (!busy()) while (idleWaiters.length) idleWaiters.shift()();
  };
  const art = {}; // asset name → url, once it has loaded
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const ms = (x) => (reduced() ? 1 : x);
  const wait = (x) => new Promise((r) => setTimeout(r, ms(x)));
  const color = (seat) => playerColor(info, seat);
  const nameOf = (seat) => playerName(info, view, seat);

  /** Use a picture when its file exists (phase 2's art); redraw when it arrives. */
  function want(name) {
    if (name in art) return art[name];
    art[name] = null;
    if (!ART.has(name)) return null;
    const img = new Image();
    img.onload = () => {
      art[name] = asset(name);
      drawnMap = null;
      if (view) render();
      if (starPanel && view) starPanel.el.innerHTML = starPanelHTML(starPanel.star);
    };
    img.src = asset(name);
    return null;
  }

  function drawMap() {
    const m = MAPS[view.map];
    if (drawnMap === `${view.map}:${rot}`) return;
    drawnMap = `${view.map}:${rot}`;
    // The sky (E-127): the map's picture under a dark blue veil; the Donut Ring's outer swirl, dimmed, turns on its own.
    // E-155: a stretched map's sky is stretched with it (`m.sky`: its scale and shift), so its clouds stay under the
    // clusters and the swirl round the Donut.
    const bg = want(`bg-${view.map}.webp`);
    const k = m.sky?.k ?? 1, dy = (m.sky?.dy ?? 0) * MAP_SCALE;
    const sx = (x) => 960 + (x - 960) * k, sy = (y) => 540 + (y - 540) * k + dy;
    let back = bg ? `<image href="${bg}" x="${sx(0)}" y="${sy(0)}" width="${1920 * k}" height="${1080 * k}" preserveAspectRatio="xMidYMid slice"/>` : "";
    back += `<rect class="ne-veil" x="0" y="0" width="1920" height="1080"/>`;
    const sw = SWIRL[view.map];
    if (bg && sw) {
      // Under the veil, the sky's colour over the still picture's swirl; over it, the turning swirl without outlines.
      const [x, y, r] = [sx(sw.x), sy(sw.y), sw.r * k];
      back = back.replace(`<rect class="ne-veil"`, `<circle cx="${x}" cy="${y}" r="${sw.bed * k}" fill="url(#ne-swirlbed-${view.map})"/><rect class="ne-veil"`);
      const pic = want(`swirl-${view.map}.webp`);
      if (pic) back += `<g class="ne-swirl" style="transform-origin:${x}px ${y}px"><image href="${pic}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}"/></g>`;
    }
    $(".ne-backdrop").innerHTML = back;
    let s = "";
    for (const gx of GALAXIES[view.map] ?? []) {
      const pic = want(`${gx.pic}.webp`);
      if (pic) s += `<image class="ne-galaxy" href="${pic}" x="${gx.x - gx.r}" y="${gx.y - gx.r}" width="${2 * gx.r}" height="${2 * gx.r}" style="animation-duration:${Math.abs(gx.s)}s${gx.s < 0 ? ";animation-direction:reverse" : ""}"/>`;
    }
    for (const c of m.clusters) {
      const neb = want(`nebula-${TINT_FILE[c.tint] ?? "pink"}.webp`);
      s += neb ? `<image class="ne-neb" href="${neb}" x="${c.x - c.rx}" y="${c.y - c.ry}" width="${2 * c.rx}" height="${2 * c.ry}" opacity=".26" preserveAspectRatio="xMidYMid meet"/>` : `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}" fill="${c.tint}" opacity=".12"/>`;
    }
    const hole = want("blackhole-soft.webp"); // E-143: its outline and border taken out, its edge fading (scripts/nebula-swirls.py)
    if (m.hole) s += hole ? `<image class="ne-hole" href="${hole}" x="${m.hole.x - m.hole.r * 1.15}" y="${m.hole.y - m.hole.r * 1.15}" width="${m.hole.r * 2.3}" height="${m.hole.r * 2.3}"/>` : `<circle cx="${m.hole.x}" cy="${m.hole.y}" r="${m.hole.r * 1.25}" fill="url(#ne-donut)"/>`;
    if (m.core) s += `<circle cx="${m.core.x}" cy="${m.core.y}" r="${m.core.r * 1.6}" fill="url(#ne-core)"/>`;
    $(".ne-bg").innerHTML = s;
    let stars = "", names = "";
    const a = (rot * Math.PI) / 180;
    m.stars.forEach((st, i) => {
      const pic = want(`${KIND_FILE[st.c]}.webp`);
      stars += `<g class="ne-star" data-star="${i}" transform="translate(${st.x} ${st.y})">${pic ? `<image href="${pic}" x="-24" y="-24" width="48" height="48"/>` : kindGlyph(st.c, 13)}</g>`;
      const sight = m.sights.find((x) => x.star === i);
      const sightPic = sight && want(`sight-${SIGHT_FILE[sight.name] ?? "cafe"}.webp`);
      if (sight) stars += sightPic ? `<image class="ne-sightpic" href="${sightPic}" x="${st.x + 6}" y="${st.y - 52}" width="40" height="40"><title>${esc(sight.name)}</title></image>` : `<g class="ne-sight" transform="translate(${st.x + 14} ${st.y - 30})"><line x1="0" y1="0" x2="0" y2="18"/><path d="M0,0 L14,4 L0,9Z"/></g>`;
      const lx = st.x - Math.sin(a) * 30, ly = st.y + Math.cos(a) * 30;
      names += `<text class="ne-name" data-star="${i}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" transform="rotate(${rot} ${lx.toFixed(1)} ${ly.toFixed(1)})">${esc(st.n)}</text>`;
    });
    $(".ne-stars").innerHTML = stars;
    $(".ne-names").innerHTML = names;
  }

  /** Lanes claimed so far; a lane being beamed in is drawn by its animation, not here. */
  const pending = new Set();
  const layerHTML = new WeakMap(); // a map layer → the SVG last written into it
  /** Write a map layer's SVG only when it changed (every update redraws the lanes and the highlights). */
  function drawLayer(el, html) {
    if (layerHTML.get(el) === html) return;
    layerHTML.set(el, html);
    el.innerHTML = html;
  }
  function drawLanes() {
    const m = MAPS[view.map];
    let s = "";
    m.lanes.forEach(([a, b, len], id) => {
      const A = m.stars[a], B = m.stars[b];
      const o = pending.has(id) ? -1 : view.owner[id];
      if (o >= 0) s += `<line class="ne-lane own" data-lane="${id}" data-owner="${o}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" style="--c:${color(o)}"/>`;
      else s += `<line class="ne-lane free len${len}" data-lane="${id}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
      if (view.event.kind === "comet" && view.event.lane === id) s += `<line class="ne-comet" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
      if (o < 0 && len > 1) {
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        s += `<g transform="translate(${mx} ${my})"><circle class="ne-len" r="10"/><text class="ne-lentext" y="5" transform="rotate(${rot})">${len}</text></g>`;
      }
    });
    if (view.event.kind === "wormhole") {
      const A = m.stars[view.event.a], B = m.stars[view.event.b];
      s += `<line class="ne-worm" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
    }
    drawLayer($(".ne-lanes"), s);
  }

  /** The event's and the forecast's stars glow (Klaus, E-122: whatever is named can be found on the board). */
  function drawHighlights() {
    const m = MAPS[view.map];
    let s = "";
    for (const [ev, cls] of [[view.event, "now"], [view.next, "next"]]) {
      for (const i of eventStars(m, ev)) s += `<circle class="ne-hl ${cls}" cx="${m.stars[i].x}" cy="${m.stars[i].y}" r="26"/>`;
      if (ev.kind === "nebula") {
        const c = m.clusters[ev.cluster];
        s += `<ellipse class="ne-haze ${cls}" cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}"/>`;
      }
    }
    const station = want("home-station.webp");
    for (const c of view.companies) {
      const st = m.stars[c.home];
      s += station ? `<image href="${station}" x="${st.x - 30}" y="${st.y - 30}" width="60" height="60"/>` : "";
      s += `<circle class="ne-home" cx="${st.x}" cy="${st.y}" r="21" style="--c:${color(c.seat)}"/>`;
    }
    drawLayer($(".ne-fx-under"), s);
  }

  /**
   * The standings facing east or west (Klaus, E-195): one finger drags them along the panel's length (its own x axis,
   * however the panel is turned: up and down on the screen), a wheel too. Only while the panel lies along its length.
   */
  function rowScroll(el, inner) {
    let down = null;
    const along = (dx, dy) => {
      const a = (rot * Math.PI) / 180, k = box.getBoundingClientRect().width / 1920 || 1;
      return (dx * Math.cos(a) + dy * Math.sin(a)) / k;
    };
    el.addEventListener("pointerdown", (e) => {
      if (!inner.classList.contains("wide")) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft };
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener("pointermove", (e) => {
      if (!down || down.id !== e.pointerId) return;
      el.scrollLeft = down.left - along(e.clientX - down.x, e.clientY - down.y);
    });
    const up = (e) => down?.id === e.pointerId && (down = null);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", (e) => {
      if (!inner.classList.contains("wide")) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY + e.deltaX;
    }, { passive: false });
  }

  const panelHTML = new WeakMap(); // a panel's inner box → the HTML last written into it
  function panelBox(el, wide, html) {
    const inner = el.querySelector(".ne-inner");
    inner.style.width = `${wide ? PANEL.h : PANEL.w}px`;
    inner.style.height = `${wide ? PANEL.w : PANEL.h}px`;
    inner.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    inner.classList.toggle("wide", wide);
    // Unchanged: the same as written last (the log's scrolling adds to what the browser gives back), or as it stands
    // (the timer's gauge, filled since).
    if (panelHTML.get(inner) === html || inner.innerHTML === html) return;
    // The round log keeps where it was scrolled to (E-135).
    const top = inner.querySelector(".ne-log")?.scrollTop ?? 0;
    const listTop = inner.querySelector(".ne-standings")?.scrollTop ?? 0;
    const listLeft = inner.querySelector(".ne-standings")?.scrollLeft ?? 0;
    inner.innerHTML = html;
    panelHTML.set(inner, html);
    // The standings scroll like the round log (Klaus, E-169), and keep where they were scrolled to. Facing east or west
    // the companies stand side by side along the panel's length and scroll along it (Klaus, E-195).
    const list = inner.querySelector(".ne-standings");
    if (list) (list.scrollTop = listTop), (list.scrollLeft = listLeft), touchScroll(list), rowScroll(list, inner);
    const log = inner.querySelector(".ne-log");
    if (!log) return;
    log.scrollTop = top;
    // One finger scrolls the round log (Klaus, E-135) in the panel's own direction, however the board is turned; a
    // drag is no tap (a face in the log does not light up after a scroll).
    touchScroll(log);
    logFade(log);
  }
  /** A fade at the log's foot while there is more below. */
  const logFade = (log) => log.classList.toggle("more", log.scrollTop + log.clientHeight < log.scrollHeight - 2);
  box.addEventListener("scroll", (e) => e.target?.classList?.contains("ne-log") && logFade(e.target), { capture: true });
  const face = (species, cls = "ne-face") => {
    const pic = want(`alien-${SPECIES_ID[species]}.webp`);
    return pic ? `<img class="${cls} pic" src="${pic}" alt="">` : `<span class="${cls}" style="--c:${SPECIES_INFO[species].tint}"></span>`;
  };

  const evPic = (kind) => {
    const pic = want(`event-${kind}.webp`);
    return pic ? `<img class="ne-evpic" src="${pic}" alt="">` : "";
  };
  function renderPanels() {
    const m = MAPS[view.map];
    const wide = rot === 90 || rot === -90;
    const ev = describeEvent(m, view.event), nx = describeEvent(m, view.next);
    const first = view.dispatch[0];
    const left =
      drawing()
        ? `<h2>Who goes first?</h2><div class="ne-starter"><p class="ne-pick"><b>Drawing…</b></p><p class="ne-small">The light stops on the company that goes first.</p></div>`
        : view.phase === "starter"
        ? `<h2>Who goes first?</h2><div class="ne-starter"><p>Tap a player's box to choose who goes first, or leave it to chance.</p>
          <p class="ne-pick">${view.starter?.pick !== null && view.starter?.pick !== undefined ? `<span style="--c:${color(view.starter.pick)}"><i class="ne-firsticon"></i> ${esc(nameOf(view.starter.pick))}</span>` : "<b>Random</b>"}</p>
          ${info.boardControl ? `<button type="button" class="ne-start">Start</button>` : `<p>The table starts the game.</p>`}
          <p class="ne-small">It goes first in round 2 too; then the marker moves one seat clockwise every round.</p></div>`
        : `<h2>Round ${view.round} of ${view.rounds}</h2>
      ${view.eventsOn === false ? "" : `<div class="ne-ev now" data-ev="now">${evPic(view.event.kind)}<small>Now</small><b>${esc(ev.title)}</b><span>${esc(ev.text)}</span></div>`}
      ${nextCard(nx)}
      ${view.phase === "ending" || isFinished(view) ? "" : `<div class="ne-first" style="--c:${color(first)}"><i class="ne-firsticon"></i> <b>${esc(nameOf(first))}</b> goes first${view.round === 2 ? " again" : ""}<span>then clockwise · Fly, Recruit, Build, Refit</span></div>`}
      <div class="ne-log">${logHTML()}</div>
      <div class="ne-caption">${captionText()}</div>`;
    panelBox($(".ne-left"), wide, left);
    applyMark();
    const cards = view.port
      .map((c, i) => (c ? `<div class="ne-card${c.linked ? " ne-linked" : ""}" data-port="${i}">${face(c.species)}<b>${esc(SPECIES_INFO[c.species].name)}</b><span class="ne-trip">${esc(starName(m, c.from))} → ${esc(starName(m, c.to))}</span><span class="ne-fare"><i class="ne-smile"></i> ${c.fare}</span><small>${esc(SPECIES_INFO[c.species].traitShort)}</small><small class="ne-homeline">${esc(homeText(m, c.species))}</small></div>` : "")) // an empty place shows nothing (Klaus, E-144)
      .join("");
    // Coverage (Klaus, E-160): the share of the map's stars that a claimed lane touches, whoever owns it, in whole per cent.
    const touched = new Set();
    view.owner.forEach((o, id) => o >= 0 && id < m.lanes.length && (touched.add(m.lanes[id][0]), touched.add(m.lanes[id][1])));
    const coverage = Math.round((100 * touched.size) / m.stars.length);
    // A tap on the title switches the box to the standings and back (Klaus, E-161): the four leading companies by
    // Smiles, each with the Smiles it would have if the game ended now (the final score from credits, passengers left
    // and clusters served).
    // Once there is a winner the box shows the standings for good: the passengers are no longer needed (Klaus, E-169).
    if (isFinished(view) !== endStandings) (endStandings = isFinished(view)), (showStandings = endStandings);
    const gauge = gaugeHTML();
    // Every company (Klaus, E-169); the list scrolls with one finger in the panel's own direction.
    const ranked = [...view.companies].sort((p, q) => q.smiles - p.smiles || q.outlook - p.outlook || view.order.indexOf(p.seat) - view.order.indexOf(q.seat));
    // Equal Smiles share a rank, and the next rank skips the shared places: 1, 1, 3 (Klaus, E-168).
    // How the end figure is made (Klaus, E-169): what the final score adds to the Smiles.
    const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);
    const partsText = (c) => {
      const p = c.parts;
      // Two short lines, so nothing breaks in the middle of a part.
      const adds = `${signed(p.credits)} from ¢, ${signed(p.grand)} clusters`;
      return isFinished(view)
        ? `${c.smiles - p.credits - p.grand + p.penalty} in flight, −${p.penalty} left<br>${adds}`
        : `${adds}<br>−${p.penalty} left = ${c.outlook} at the end`;
    };
    const rankOf = (c) => 1 + view.companies.filter((o) => o.smiles > c.smiles).length;
    const standings = `<ol class="ne-standings">${ranked.map((c) => `<li style="--c:${color(c.seat)}" data-rank="${rankOf(c)}"><b>${esc(nameOf(c.seat))}</b><span class="ne-now"><i class="ne-smile"></i> ${c.smiles}</span><span class="ne-then">${partsText(c)}</span></li>`).join("")}</ol>`;
    // The numbers under the title while the standings show, facing north or south (Klaus, E-169): more room for the list.
    const top = showStandings && !wide && !gauge;
    const title = endStandings ? `<h2 class="ne-porttitle">Standings</h2>` : `<h2 class="ne-porttitle" data-standings role="button">${showStandings ? "Standings" : "Spaceport"}</h2>`;
    const deck = `<p class="ne-deck"><span>${view.deck} passengers</span><span>${view.lanesLeft} free lanes</span><span>Coverage ${coverage}%</span></p>`;
    // With a timer, the gauge and the numbers lead the passengers, in line with them (Klaus, E-141).
    panelBox($(".ne-right"), wide, gauge
      ? `${title}<div class="ne-cards"><div class="ne-timertile">${gauge}${deck}</div>${showStandings ? standings : cards}</div>`
      : top
      ? `${title}<div class="ne-deckrow ne-decktop">${deck}</div><div class="ne-cards">${standings}</div>`
      : `${title}<div class="ne-cards">${showStandings ? standings : cards}</div><div class="ne-deckrow">${deck}</div>`);
    tickGauge();
  }

  // ---------- the end waits for the board (Klaus, E-137) ----------
  let endFired = false;
  /** When the last round has been shown, the board tells the rules (the timer "over", fired early): then the final score. */
  function endWhenShown() {
    if (gone || endFired || view?.phase !== "ending" || running || queue.length || !info?.boardControl) return;
    endFired = true;
    ctx.skipTimer?.("over");
  }

  // ---------- the round's timer (Klaus, E-138): a ring of segments that empty as time runs out ----------
  /** Where the round's timer stands: segments lit (of 24), whole seconds left, and the last 20 % (Klaus, E-138). */
  function gaugeNow() {
    const left = remainingMs(info, "round");
    if (left === null) return { left, on: GAUGE_SEGS, sec: "", low: false };
    const share = Math.max(0, Math.min(1, left / view.roundMs));
    return { left, share, on: Math.ceil(share * GAUGE_SEGS), sec: String(Math.ceil(left / 1000)), low: share <= 0.2 && left > 0 };
  }
  /**
   * The gauge while a round runs with a time limit, as it stands now, so a panel drawn again while the timer runs is
   * the same as the one shown (panelBox keeps it). Written as the browser writes it back (closed SVG tags).
   */
  function gaugeHTML() {
    if (!(view.roundMs > 0) || view.phase !== "orders") return "";
    const g = gaugeNow();
    const segs = GAUGE_PATHS.map((d, i) => `<path class="seg${i >= g.on ? " off" : ""}" data-i="${i}" d="${d}"></path>`).join("");
    return `<div class="ne-gauge${g.low ? " low" : ""}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring" cx="50" cy="50" r="33"></circle>${segs}</svg><b class="ne-gaugesec">${g.sec}</b></div>`;
  }
  let gaugeTimer = 0, bellRound = -1;
  const gaugeShown = new WeakMap(); // gauge element → its segments lit and seconds as last written
  /** Fill the gauge from the round's timer; a glowing frame from 20 % left, a bell once at 10 % (Klaus, E-138). */
  function tickGauge() {
    clearTimeout(gaugeTimer);
    const g = box.querySelector(".ne-gauge");
    if (!g || gone) return;
    const { left, share, on, sec, low } = gaugeNow();
    if (left === null) return;
    const key = `${on}|${sec}|${low}`;
    if (gaugeShown.get(g) !== key) {
      gaugeShown.set(g, key);
      for (const seg of g.querySelectorAll(".seg")) seg.classList.toggle("off", Number(seg.dataset.i) >= on);
      g.querySelector(".ne-gaugesec").textContent = sec;
      g.classList.toggle("low", low);
    }
    if (share <= 0.1 && left > 0 && bellRound !== view.round) ((bellRound = view.round), cue(info, "bell"));
    if (left > 0) gaugeTimer = setTimeout(tickGauge, 250);
  }

  /**
   * The card under Now (Klaus, E-136): next round's event; in the last round "End of game" with what the end brings;
   * once the game is over and the winner was announced, a button that shows the announcement again.
   */
  function nextCard(nx) {
    if (view.phase === "over" && winShown) return `<button type="button" class="ne-ev next ne-end ne-again" data-showwin><small>The game is over</small><b>Show again</b><span>the winner's announcement</span></button>`;
    // "ending": the game ended early (every lane claimed, no passengers left), so no next round comes either.
    if (isFinished(view) || isLastRound(view))
      return `<div class="ne-ev next ne-end"><small>${view.phase === "over" ? "The game is over" : "After this round"}</small><b>End of game</b><span>${endText(false)}</span></div>`;
    // Without space events (Klaus, E-137) only the end's card shows, in the last round.
    if (view.eventsOn === false) return "";
    return `<div class="ne-ev next" data-ev="next">${evPic(view.next.kind)}<small>Next round</small><b>${esc(nx.title)}</b><span>${esc(nx.text)}</span></div>`;
  }

  // ---------- the winner's announcement (Klaus, E-136) ----------
  let winShown = false, winEl = null, winTimer = 0;
  const CUP = `<svg class="ne-cup" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v4a5 5 0 0 1-10 0zM5 4H2v2a4 4 0 0 0 4 4M19 4h3v2a4 4 0 0 1-4 4M10 13h4v4h3v3H7v-3h3z" fill="currentColor"/></svg>`;
  /** In the middle, turned to the board's facing: who won, their Smiles and how the end added up, then everyone else. */
  function showWin() {
    if (!view || view.phase !== "over" || gone) return;
    hideWin(true);
    const ranked = [...view.companies].sort((a, b) => b.smiles - a.smiles);
    const winners = view.winners ?? [];
    const w = view.companies.find((c) => c.seat === winners[0]);
    if (!w) return;
    const f = w.final;
    const names = winners.map((x) => esc(nameOf(x)));
    const ending = { lanes: "Every lane is claimed", passengers: "No passengers left to recruit" }[view.ending] ?? `After ${view.round} rounds`;
    winEl = document.createElement("div");
    winEl.className = "ne-win";
    winEl.style.setProperty("--c", color(w.seat));
    winEl.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    winEl.innerHTML = `<div class="ne-wincard"><small>${esc(ending)} · ${view.companies.length} companies</small>
      <div class="ne-winwho">${CUP} ${names.join(" and ")} ${winners.length > 1 ? "share the win" : "wins"}!</div>
      <div class="ne-winpts"><i class="ne-smile"></i> ${w.smiles} Smiles</div>
      ${f ? `<div class="ne-winparts"><span>${w.smiles - f.credits - f.grand + f.penalty} in flight</span><span>+${f.credits} from ¢</span><span>+${f.grand} for clusters</span>${f.penalty ? `<span>−${f.penalty} for passengers left</span>` : ""}</div>` : ""}
      <div class="ne-winrule"></div>
      <ol class="ne-winrest">${ranked.filter((c) => !winners.includes(c.seat)).map((c) => `<li style="--c:${color(c.seat)}"><b>${esc(nameOf(c.seat))}</b> <i class="ne-smile"></i> ${c.smiles}</li>`).join("")}</ol>
      <p class="ne-winhint">Tap to close</p></div>`;
    box.appendChild(winEl);
    sparkle(plateAt(w.seat), w.seat, 12);
    if (!reduced()) winEl.animate([{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.04, offset: 0.7 }, { opacity: 1, scale: 1 }], { duration: 700, easing: "cubic-bezier(.2,.8,.3,1)" });
    winEl.addEventListener("click", (e) => (e.stopPropagation(), hideWin()));
    clearTimeout(winTimer);
    winTimer = setTimeout(() => hideWin(), 15_000);
    if (!winShown) ((winShown = true), render(false));
  }
  function hideWin(now = false) {
    clearTimeout(winTimer);
    const el = winEl;
    winEl = null;
    if (!el) return;
    if (now || reduced()) return void el.remove();
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.then(() => el.remove(), () => el.remove());
  }

  /**
   * The round log (Klaus, E-128): what each of the last two rounds did, newest first, a line per company and kind as
   * they were carried out. While the board still shows a round, that round is left out until it has been shown.
   */
  function logHTML() {
    const m = MAPS[view.map];
    // While the board still shows the last round, its lines wait until it has been shown.
    const showing = running || queue.length > 0;
    // The last five rounds (Klaus, E-169); the log scrolls.
    const logs = (showing ? [view.prev, ...(view.older ?? [])] : [view.last, view.prev, ...(view.older ?? [])]).filter(Boolean);
    const out = [];
    for (const lg of logs.slice(0, 5)) {
      const face = (t) => {
        const pic = want(`alien-${SPECIES_ID[t.species]}.webp`);
        return pic ? `<img class="ne-logface" src="${pic}" alt="" data-trip="${t.from},${t.to},${t.species}">` : "";
      };
      const lines = logEntries(view, lg, m, nameOf, esc, face).map((e) => logItemHTML(e, esc, nameOf, color, e.trip ? `${e.text} <i class="ne-smile"></i>` : e.text));
      out.push(`<small>Round ${lg.round}</small><ul>${lines.join("")}</ul>`);
    }
    return out.join("") || `<small>Round log</small><ul><li class="ev">Nothing yet</li></ul>`;
  }

  function captionText() {
    if (view.phase === "over") return `<b>${esc(view.winners.map(nameOf).join(" and "))}</b> ${view.winners.length > 1 ? "win" : "wins"}!`;
    if (nowKind) return `<b class="ne-nowkind">${nowKind}</b>${now}`;
    if (now) return now;
    // The end waits for the board (E-137): nobody chooses any more; the final score follows.
    if (view.phase === "ending") return "The last round: then the final score";
    const waiting = view.companies.filter((c) => !c.locked).map((c) => esc(nameOf(c.seat)));
    return waiting.length ? `Choosing: ${waiting.join(", ")}` : "Revealing…";
  }

  function plateText(seat) {
    const c = view.companies.find((x) => x.seat === seat);
    if (!c) return "";
    let badge = "";
    if (view.phase === "over" && view.winners.includes(seat)) badge = `<span class="ne-badge win">Winner</span>`;
    // While the board still shows the last round (its order tokens on the plates), the new round's choosing waits
    // (Klaus, E-146): no "Choosing…" beside last round's "Build".
    else if (!isFinished(view) && !busy()) badge = `<span class="ne-badge ${c.locked ? "ready" : "choosing"}">${c.locked ? "Ready" : "Choosing…"}</span>`;
    // The first company's marker (E-128): on the company going first this round, or the one picked to go first.
    // While the light show runs the marker waits; it lands on the company drawn (E-133).
    const firstSeat = view.phase === "starter" ? view.starter?.pick : isFinished(view) || drawing() ? null : view.dispatch[0];
    if (view.phase === "starter") badge = "";
    const marker = firstSeat === seat ? `<i class="ne-firstmark" title="Goes first"></i>` : "";
    // While everyone chooses, a golden badge says who moves first this round (Klaus, E-135).
    const mover = view.phase === "orders" && !drawing() && firstSeat === seat ? `<span class="ne-badge mover">First Mover</span>` : "";
    // The delivered row (Klaus, E-144): up to 10 faces, overlapping (later ones on top) when they would not fit in
    // DOCK_W board pixels; more as "+n". The details window shows them all.
    const shownN = Math.min(10, c.delivered.length);
    const ov = shownN > 1 ? Math.min(2, Math.floor((DOCK_W - DOCK_ICON * shownN) / (shownN - 1))) : 2;
    const dock = c.delivered.slice(-10).map((d) => {
      const pic = want(`alien-${SPECIES_ID[d.species]}.webp`);
      return pic ? `<img src="${pic}" alt="" data-trip="${d.from},${d.to},${d.species}">` : `<i style="--c:${SPECIES_INFO[d.species].tint}" data-trip="${d.from},${d.to},${d.species}"></i>`;
    });
    return `${badge}${mover}${marker}<span class="ne-line"><span class="ne-stat smiles"><i class="ne-smile"></i> ${c.smiles}</span> <span class="ne-stat"><i class="ne-coinicon"></i> ${c.credits}</span> <span class="ne-stat"><i class="ne-ticket"></i> ${c.hand}</span>${c.modules.map((mo) => `<i class="ne-mod" style="--m:url(${want(`module-${mo}.webp`) ?? ""})" title="${esc(MODULE_INFO[mo]?.name ?? "")}"></i>`).join("")}</span><span class="ne-dock" style="--ov:${ov}px">${dock.join("")}${c.delivered.length > 10 ? `<em>+${c.delivered.length - 10}</em>` : ""}</span>`;
  }

  // ---------- animations ----------

  /** The plates sit nearer the edges than the platform's places (Klaus, E-127): the same positions everywhere here. */
  const plates = () => platePositions(info?.seatPositions ?? []);
  const plateAt = (seat) => toMap(plates()[seat] ?? { x: 960, y: 540 });
  /** A company's seat plate (render() marks each with its seat). */
  const plateOf = (seat) => box.querySelector(`.kit-plate[data-ne-seat="${seat}"]`);
  /** An SVG element in the animation layer. */
  const el = (tag, attrs) => svg(tag, attrs, $(".ne-anim"));
  function liner(seat) {
    const g = el("g", { class: "ne-liner" });
    g.style.setProperty("--c", color(seat));
    const pic = art["liner-top.webp"], livery = art["liner-livery.webp"];
    const id = `ne-livery-${seat}`;
    g.innerHTML = pic
      ? `<defs><mask id="${id}" maskContentUnits="userSpaceOnUse"><image href="${livery}" x="-32" y="-32" width="64" height="64"/></mask></defs><image href="${pic}" x="-32" y="-32" width="64" height="64"/>${livery ? `<rect x="-32" y="-32" width="64" height="64" fill="${color(seat)}" mask="url(#${id})" style="mix-blend-mode:multiply"/>` : ""}`
      : `<path d="M0,-24 C13,-12 13,10 8,18 L-8,18 C-13,10 -13,-12 0,-24Z" fill="${color(seat)}" stroke="#1F1A3D" stroke-width="3.5"/><circle cy="-6" r="5" fill="#4FC3FF" stroke="#1F1A3D" stroke-width="2.5"/><path d="M-5,19 Q0,34 5,19Z" fill="#4FC3FF"/>`;
    return g;
  }
  const at = (p, angle) => `translate(${p.x}px, ${p.y}px) rotate(${angle}deg)`;
  /** A coin flying from a point to a plate. */
  async function coinTo(from, seat) {
    const to = plateAt(seat);
    const pic = art["coin.webp"];
    const g = el("g", { class: "ne-coin" });
    g.innerHTML = pic ? `<image href="${pic}" x="-14" y="-14" width="28" height="28"/>` : `<circle r="12"/><text y="5">¢</text>`;
    await g.animate([{ transform: `translate(${from.x}px, ${from.y}px) scale(1.4)` }, { transform: `translate(${to.x}px, ${to.y}px) scale(.6)`, opacity: 0.2 }], { duration: ms(700), easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
    g.remove();
  }
  /** "+n ☺" rising at a point. */
  function pop(p, text, seat) {
    const t = el("text", { class: "ne-pop", x: p.x, y: p.y - 30, transform: `rotate(${rot} ${p.x} ${p.y - 30})` });
    t.textContent = text;
    t.style.setProperty("--c", color(seat));
    t.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 -10px", offset: 0.25 }, { opacity: 0, translate: "0 -40px" }], { duration: ms(1300), easing: "ease-out" }).finished.then(() => t.remove(), () => t.remove());
  }
  function sparkle(p, seat, n = 7) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = el("circle", { class: "ne-spark", cx: p.x, cy: p.y, r: 5 });
      c.style.setProperty("--c", color(seat));
      c.animate([{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * 46}px, ${Math.sin(a) * 46}px)`, opacity: 0 }], { duration: ms(700), easing: "ease-out" }).finished.then(() => c.remove(), () => c.remove());
    }
  }

  async function showFlight(step, t, k) {
    const m = MAPS[view.map];
    const card = view.companies.find((c) => c.seat === step.seat)?.delivered.find((d) => d.id === t.card);
    if (!card) return;
    let star = card.from;
    const pts = [m.stars[star]];
    for (const id of t.lanes) {
      const [a, b] = id < m.lanes.length ? m.lanes[id] : [prevEvent?.a, prevEvent?.b];
      star = a === star ? b : a;
      pts.push(m.stars[star]);
    }
    now = `<span style="--c:${color(step.seat)}">${esc(nameOf(step.seat))} flies ${esc(SPECIES_INFO[card.species].name)}: ${esc(m.stars[card.from].n)} → ${esc(m.stars[card.to].n)}</span>`;
    renderPanels();
    const trail = el("polyline", { class: "ne-trail", points: pts.map((p) => `${p.x},${p.y}`).join(" ") });
    trail.style.setProperty("--c", color(step.seat));
    const len = pts.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
    trail.style.strokeDasharray = `${len}`;
    trail.style.strokeDashoffset = `${len}`;
    const ship = liner(step.seat);
    const frames = [];
    pts.forEach((p, i) => {
      const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(0, i - 1)];
      const ang = (Math.atan2((i < pts.length - 1 ? q.y - p.y : p.y - r.y), (i < pts.length - 1 ? q.x - p.x : p.x - r.x)) * 180) / Math.PI + 90;
      frames.push({ transform: at(p, ang), offset: i / (pts.length - 1) });
    });
    cue(info, "launch");
    const dur = ms(LANE_MS * t.lanes.length + 200);
    hum(info, dur);
    trail.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: dur, fill: "forwards", easing: "linear" });
    // Tolls: a coin from each foreign lane to its owner, as the liner passes it.
    const owners = Object.entries(t.tolls ?? {});
    owners.forEach(([seat, amt], i) => {
      setTimeout(() => {
        if (gone) return;
        const lane = t.lanes.find((id) => view.owner[id] === Number(seat)) ?? t.lanes[0];
        const [a, b] = lane < m.lanes.length ? m.lanes[lane] : [card.from, card.to];
        const mid = { x: (m.stars[a].x + m.stars[b].x) / 2, y: (m.stars[a].y + m.stars[b].y) / 2 };
        for (let c = 0; c < Math.min(3, amt); c++) setTimeout(() => coinTo(mid, Number(seat)), ms(c * 120));
        cue(info, "toll");
      }, ms((dur * (i + 1)) / (owners.length + 1)));
    });
    await ship.animate(frames, { duration: dur, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
    const end = pts[pts.length - 1];
    cue(info, "smile"); // a cheerful "whee-ding" (Klaus, E-152)
    voice(info, card.species, view.round * 31 + k);
    sparkle(end, step.seat);
    pop(end, `+${t.smiles} ☺`, step.seat);
    if (t.tips) setTimeout(() => coinTo(end, step.seat), ms(200));
    await wait(450);
    ship.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(300), fill: "forwards" }).finished.then(() => ship.remove(), () => ship.remove());
    setTimeout(() => trail.remove(), ms(1500));
  }

  async function showBuild(step) {
    const m = MAPS[view.map];
    const lanes = [...(step.won ?? []).map((id) => [id, true]), ...(step.lost ?? []).map((id) => [id, false])];
    now = `<span style="--c:${color(step.seat)}">${esc(nameOf(step.seat))} builds ${lanes.map(([id]) => laneName(m, id, esc)).join(", ")}</span>`;
    renderPanels();
    for (const [id, won] of lanes) {
      // From the star the company already serves (Klaus, E-138): its home or an end of a lane it had before this one.
      const home = view.companies.find((c) => c.seat === step.seat)?.home;
      const served = new Set([home]);
      view.owner.forEach((o, l) => o === step.seat && l !== id && !pending.has(l) && (served.add(m.lanes[l][0]), served.add(m.lanes[l][1])));
      let [a, b] = m.lanes[id];
      if (served.has(b) && !served.has(a)) [a, b] = [b, a];
      const A = m.stars[a], B = m.stars[b];
      const beam = el("line", { class: `ne-beam${won ? "" : " lost"}`, x1: A.x, y1: A.y, x2: B.x, y2: B.y });
      beam.style.setProperty("--c", color(step.seat));
      const len = Math.hypot(B.x - A.x, B.y - A.y);
      beam.style.strokeDasharray = `${len}`;
      cue(info, won ? "build" : "clash");
      await beam.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: ms(won ? 550 : 400), fill: "forwards", easing: "ease-out" }).finished.catch(() => {});
      if (won) {
        pending.delete(id);
        drawLanes();
        sparkle(B, step.seat, 5);
        beam.remove();
      } else {
        const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        sparkle(mid, step.seat, 9);
        pop(mid, "Taken!", step.seat);
        coinTo(mid, step.seat);
        await beam.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(350), fill: "forwards" }).finished.catch(() => {});
        beam.remove();
      }
    }
    for (const id of step.dropped ?? []) pending.delete(id);
  }

  async function showToPlate(step, text, sound) {
    now = `<span style="--c:${color(step.seat)}">${esc(nameOf(step.seat))} ${esc(text)}</span>`;
    renderPanels();
    cue(info, sound);
    const p = plateAt(step.seat);
    sparkle(p, step.seat, 6);
    await wait(650);
  }

  let prevEvent = null;
  async function play(job) {
    if (job.name === "reveal") {
      const tokens = $(".ne-tokens");
      tokens.innerHTML = "";
      for (const [seat, kind] of Object.entries(job.data.orders)) {
        // On the surface (not the map's scaled world), turned with its plate.
        const p = plates()[Number(seat)] ?? { x: 960, y: 540, rot: 0 };
        const pic = art[`order-${kind}.webp`];
        const t = document.createElement("div");
        t.className = `ne-token k-${kind}`;
        t.style.left = `${p.x}px`;
        t.style.top = `${p.y}px`;
        t.style.setProperty("--r", `${p.rot ?? 0}deg`);
        t.style.setProperty("--c", color(Number(seat)));
        t.innerHTML = pic ? `<img src="${pic}" alt="">` : `<b>${{ fly: "Fly", build: "Build", recruit: "Recruit", refit: "Refit", pass: "Pass" }[kind]}</b>`;
        tokens.appendChild(t);
      }
      cue(info, "reveal");
      await wait(900);
    } else if (job.name === "dispatch") {
      const st = job.data;
      // The kind being carried out, as a heading over its actions (Klaus, E-143).
      nowKind = KIND_TITLE[st.kind] ?? "";
      const plate = plateOf(st.seat);
      plate?.classList.add("ne-acting");
      if (st.kind === "fly") {
        let k = 0;
        for (const t of st.trips ?? []) await showFlight(st, t, k++);
        if (!st.trips?.length) await showToPlate(st, "has nobody to fly", "ready");
      } else if (st.kind === "build") await showBuild(st);
      else if (st.kind === "recruit") await showToPlate(st, recruitText(st, { verb: ["recruits", "sends back"] }), "recruit");
      else if (st.kind === "pass") await showToPlate(st, "passes: +1¢", "ready");
      else await showToPlate(st, `fits ${MODULE_INFO[st.module]?.name ?? "a module"}`, "module");
      plate?.classList.remove("ne-acting");
      await wait(250);
    } else if (job.name === "roundEnd") {
      $(".ne-tokens").innerHTML = "";
      now = "";
      nowKind = "";
    } else if (job.name === "round") {
      const ev = job.data.event?.kind;
      cue(info, ["comet", "festival", "nebula"].includes(ev) ? ev : "round");
      await wait(300);
    } else if (job.name === "final") {
      now = "";
      nowKind = "";
      cue(info, "end");
      showWin();
    }
  }
  async function pump() {
    if (running) return;
    running = true;
    while (queue.length && !gone) {
      const job = queue.shift();
      try {
        await play(job);
      } catch {}
      render(false);
    }
    running = false;
    pending.clear();
    render();
    endWhenShown();
    releaseIdle();
  }

  /**
   * A player points at a star (the quiet intent point): it pulses in their colour with their name, then fades. With
   * `to`, a passenger's trip (E-126): the start pulses with a solid ring, the end with a dashed one, a dashed line
   * between them, and the labels say "from" and "to".
   */
  function point(seat, star, to, lanes) {
    const m = MAPS[view.map];
    const st = m.stars[star];
    if (!st) return;
    const end = to === undefined ? null : m.stars[to];
    cue(info, "hiss");
    const a = (rot * Math.PI) / 180;
    const at = (p) => ({ x: p.x + Math.sin(a) * 52, y: p.y - Math.cos(a) * 52 });
    const label = (p, text, cls = "") => {
      const l = at(p);
      return `<text class="${cls}" x="${l.x}" y="${l.y}" transform="rotate(${rot} ${l.x} ${l.y})">${text}</text>`;
    };
    const g = svg("g", { class: `ne-point${end ? " trip" : ""}` });
    g.dataset.seat = String(seat);
    g.dataset.star = String(star);
    if (end) g.dataset.to = String(to);
    g.style.setProperty("--c", color(seat));
    const rings = (p, cls = "") => `<circle class="${cls}" cx="${p.x}" cy="${p.y}" r="30"/><circle class="ring2 ${cls}" cx="${p.x}" cy="${p.y}" r="30"/>`;
    // The route the phone showed (E-127), lane by lane from the start; a dotted line only when there is none.
    let path = null;
    if (end && Array.isArray(lanes) && lanes.length) {
      path = [star];
      for (const id of lanes) {
        const [a, b] = id < m.lanes.length ? m.lanes[id] : [view.event?.a, view.event?.b];
        path.push(a === path[path.length - 1] ? b : a);
      }
      if (path.some((i) => !m.stars[i])) path = null;
    }
    const line = path
      ? `<polyline class="ne-triproute" points="${path.map((i) => `${m.stars[i].x},${m.stars[i].y}`).join(" ")}"/>`
      : end ? `<line class="ne-tripline" x1="${st.x}" y1="${st.y}" x2="${end.x}" y2="${end.y}"/>` : "";
    if (path) g.classList.add("route");
    g.innerHTML = end
      ? `${line}${rings(st, "start")}${rings(end, "end")}${label(st, `${esc(nameOf(seat))}: from ${esc(st.n)}`, "start")}${label(end, `to ${esc(end.n)}`, "end")}`
      : `${rings(st)}${label(st, `${esc(nameOf(seat))}: ${esc(st.n)}`)}`;
    $(".ne-fx").appendChild(g);
    setTimeout(() => g.remove(), POINT_MS);
  }

  /**
   * A Spaceport passenger tapped on this board (Klaus, E-127): its start and end ringed, with its name and a soft
   * airport chime, for 2 s. Only this board shows it; nothing is sent.
   */
  let spotted = null;
  function spot(i, given = null, sound = "chime") {
    const c = given ?? view?.port?.[i];
    if (!c) return;
    const m = MAPS[view.map];
    const A = m.stars[c.from], B = m.stars[c.to];
    spotted?.remove();
    const a = (rot * Math.PI) / 180;
    const label = (p, text, cls) => {
      const x = p.x + Math.sin(a) * 54, y = p.y - Math.cos(a) * 54;
      return `<text class="${cls}" x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})">${text}</text>`;
    };
    const g = svg("g", { class: "ne-spot" });
    g.dataset.port = String(i);
    g.innerHTML = `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><circle class="start" cx="${A.x}" cy="${A.y}" r="30"/><circle class="end" cx="${B.x}" cy="${B.y}" r="30"/>${label(A, `${esc(SPECIES_INFO[c.species].name)}: from ${esc(A.n)}`, "start")}${label(B, `to ${esc(B.n)}`, "end")}`;
    $(".ne-fx").appendChild(g);
    spotted = g;
    $(`.ne-right .ne-card[data-port="${i}"]`)?.classList.add("spotted");
    cue(info, sound);
    setTimeout(() => {
      g.remove();
      if (spotted === g) spotted = null;
      $(`.ne-right .ne-card[data-port="${i}"]`)?.classList.remove("spotted");
    }, SPOT_MS);
  }
  /**
   * A company's network lights up for about a second (Klaus, E-128): its lanes and the stars on them, or its home star
   * before it has a lane, in its colour, with a soft shimmer. From a banner tap on its phone (the quiet intent point,
   * `network`) or a tap on its plate here (this board only, nothing sent).
   */
  function network(seat) {
    const m = MAPS[view?.map];
    const c = view?.companies.find((x) => x.seat === seat);
    if (!m || !c) return;
    const lanes = lanesOf(view, seat);
    const stars = lanes.length ? [...new Set(lanes.flatMap((id) => m.lanes[id].slice(0, 2)))] : [c.home];
    $(`.ne-net[data-seat="${seat}"]`)?.remove();
    const g = svg("g", { class: "ne-net" });
    g.dataset.seat = String(seat);
    g.style.setProperty("--c", color(seat));
    g.innerHTML =
      lanes.map((id) => `<line x1="${m.stars[m.lanes[id][0]].x}" y1="${m.stars[m.lanes[id][0]].y}" x2="${m.stars[m.lanes[id][1]].x}" y2="${m.stars[m.lanes[id][1]].y}"/>`).join("") +
      stars.map((i) => `<circle cx="${m.stars[i].x}" cy="${m.stars[i].y}" r="28"/>`).join("");
    $(".ne-fx").appendChild(g);
    cue(info, "glow");
    setTimeout(() => g.remove(), NET_MS);
  }
  /** The plates in the order the kit draws them: the seated players with a place. */
  const plateSeat = (plate) => {
    const seated = (info?.players ?? []).filter((p) => p.seat !== null && info.seatPositions?.[p.seat]);
    return seated[[...box.querySelectorAll(".kit-plates > .kit-plate")].indexOf(plate)]?.seat;
  };
  box.addEventListener("click", (e) => {
    if (!view) return;
    // Who goes first (E-128, as Copper Pipes' E-098): a plate's tap picks (again: Random), Start begins. The board fires
    // the table's timers early, so neither counts as anybody's move. Only on a board that may act for the table.
    if (view.phase === "starter") {
      if (!info?.boardControl) return;
      if (e.target.closest(".ne-start")) return void ctx.skipTimer?.("start");
      const plate = e.target.closest(".kit-plates > .kit-plate");
      const seat = plate && plateSeat(plate);
      if (seat !== undefined && seat !== null) (cue(info, "ready"), ctx.skipTimer?.(`pick${seat}`));
      return;
    }
    // The star panel (E-195): any tap closes it (and is used for nothing else).
    if (starPanel) return void closeStarPanel();
    if (details) {
      // A tap closes the window; on another plate it may be the first of a double tap that opens that one (E-135).
      const plate = e.target.closest(".kit-plates > .kit-plate");
      const seat = plate && plateSeat(plate);
      if (seat !== undefined && seat !== null && seat !== details.seat) lastPlateTap = { seat, t: performance.now(), x: e.clientX, y: e.clientY };
      return void closeDetails();
    }
    const card = e.target.closest(".ne-right .ne-card[data-port]");
    if (card) return spot(Number(card.dataset.port));
    // A passenger's face on a plate or in the log: its trip's start and end (E-129).
    const face = e.target.closest("[data-trip]");
    if (face) {
      const [from, to, species] = face.dataset.trip.split(",").map(Number);
      return spot(-1, { from, to, species }, "smile");
    }
    if (e.target.closest("[data-showwin]")) return void (cue(info, "end"), showWin());
    if (e.target.closest("[data-standings]")) return void ((showStandings = !showStandings), cue(info, "tick"), renderPanels());
    const evCard = e.target.closest("[data-ev]");
    if (evCard) return eventTap(evCard.dataset.ev === "now" ? view.event : view.next);
    // A star (or its name) on the map: its cluster glows for a moment (Klaus, E-148, E-195); a second tap on it within
    // 300 ms and 30 px opens its panel, facing whoever tapped (E-195).
    const starEl = e.target.closest(".ne-star[data-star], .ne-name[data-star]");
    if (starEl) {
      const star = Number(starEl.dataset.star), t = performance.now();
      if (lastStarTap && lastStarTap.star === star && t - lastStarTap.t <= DOUBLE_TAP_MS && Math.hypot(e.clientX - lastStarTap.x, e.clientY - lastStarTap.y) <= DOUBLE_TAP_PX) {
        lastStarTap = null;
        return openStarPanel(star, e);
      }
      lastStarTap = { star, t, x: e.clientX, y: e.clientY };
      return clusterTap(star);
    }
    const plate = e.target.closest(".kit-plates > .kit-plate");
    const seat = plate && plateSeat(plate);
    if (seat === undefined || seat === null) return;
    // A single tap lights the network at once; a second within 300 ms and 30 px opens the company's details.
    const t = performance.now();
    if (lastPlateTap && lastPlateTap.seat === seat && t - lastPlateTap.t <= DOUBLE_TAP_MS && Math.hypot(e.clientX - lastPlateTap.x, e.clientY - lastPlateTap.y) <= DOUBLE_TAP_PX) {
      lastPlateTap = null;
      return openDetails(seat, plate);
    }
    lastPlateTap = { seat, t, x: e.clientX, y: e.clientY };
    network(seat);
  });
  let lastPlateTap = null, lastStarTap = null;

  // ---------- a star tapped: its cluster lights up (Klaus, E-148, E-195) ----------
  // E-195: the cluster's own outline (scripts/nebula-shapes.ts, in maps.js), a soft fill in its colour that fades out
  // over the outline's last band (the inset filled and blurred, clipped to the outline), a faint edge, and every star
  // of the cluster ringed in its colour, the tapped one stronger. It goes after 1.5 s or at the next star tapped; with
  // the star's panel open it stays until the panel closes.
  const CLUSTER_LIGHT_MS = 1500;
  let clusterLit = null, clusterTimer = 0, clusterSeq = 0;
  function clearCluster() {
    clearTimeout(clusterTimer);
    for (const g of clusterLit ?? []) g.remove();
    clusterLit = null;
  }
  function clusterTap(star, { hold = false, sound = true } = {}) {
    const m = MAPS[view.map];
    const k = m.stars[star]?.k;
    const c = m.clusters[k];
    if (!c) return;
    clearCluster();
    const id = `ne-ct${++clusterSeq}`;
    const sh = c.shape;
    const out = sh ? sh.out.map(smoothPath).join("") : "";
    const inner = sh && sh.inner.length ? sh.inner.map(smoothPath).join("") : out;
    const shape = svg("g", { class: `ne-clustertap${hold ? " held" : ""}` });
    shape.style.setProperty("--c", c.tint);
    shape.innerHTML = out
      ? `<defs><clipPath id="${id}c"><path d="${out}" clip-rule="evenodd"/></clipPath><filter id="${id}f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${(sh.fade / 2).toFixed(1)}"/></filter></defs>
        <g clip-path="url(#${id}c)"><path class="fill" d="${inner}" fill-rule="evenodd" filter="url(#${id}f)"/></g><path class="edge" d="${out}" fill-rule="evenodd"/>`
      : `<ellipse class="fill" cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}"/>`;
    const rings = svg("g", { class: `ne-clusterstars${hold ? " held" : ""}` });
    rings.style.setProperty("--c", c.tint);
    rings.innerHTML = m.stars.map((st, i) => (st.k === k ? `<circle class="${i === star ? "tapped" : ""}" cx="${st.x}" cy="${st.y}" r="${i === star ? 33 : 29}"/>` : "")).join("");
    $(".ne-lit").appendChild(shape); // over the clouds, under the lanes and stars (its own layer: the map is redrawn when a picture arrives)
    $(".ne-glow").appendChild(rings); // over the lanes, under the stars
    clusterLit = [shape, rings];
    if (sound) cue(info, "glow", { volume: 0.5 });
    if (!hold) clusterTimer = setTimeout(clearCluster, CLUSTER_LIGHT_MS);
  }

  // ---------- a star's panel (Klaus, E-195): a double tap on a star; any tap closes it, or 30 s ----------
  const STAR_PANEL_MS = 30000;
  let starPanel = null; // { star, el, rot, timer }
  /** The board point (1920 × 1080) under a screen point. */
  function boardPoint(e) {
    const el = $(".ne-svg");
    const mx = el?.getScreenCTM?.();
    if (!mx) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(mx.inverse());
    return { x: p.x, y: p.y };
  }
  /**
   * Which way a star's panel faces (E-195): what belongs to a player faces that player. A remote board turns to its
   * player already; on the table's board it is whoever sits clearly nearest to the tap (the nearest seated plate's turn,
   * when the next is a quarter further away), else the board's facing. `seat` is the player it faces (null: the board's
   * facing), so that it can keep facing them when the board turns or the seats change (E-200).
   */
  function facingFor(p) {
    const seats = info?.controlSeats ?? [];
    const remote = seats.length === 1 && info?.players?.find((x) => x.seat === seats[0])?.location === "remote";
    if (remote || !p) return { turn: rot, seat: null };
    const near = plates()
      .map((q, seat) => ({ q, seat }))
      .filter(({ q, seat }) => q && seated(seat))
      .map((x) => ({ ...x, d: Math.hypot(x.q.x - p.x, x.q.y - p.y) }))
      .sort((a, b) => a.d - b.d);
    // Clearly nearer to one plate than to any other (a fifth); a tap in the middle faces the board's way.
    if (!near.length || (near.length > 1 && near[0].d > 0.8 * near[1].d)) return { turn: rot, seat: null };
    return near[0].q.rot === undefined ? { turn: rot, seat: null } : { turn: near[0].q.rot, seat: near[0].seat };
  }
  const seated = (seat) => !!info?.players?.some((x) => x.seat === seat);
  function starPanelHTML(star) {
    const m = MAPS[view.map];
    const s = starInfo(m, view, star);
    if (!s) return "";
    const face = (sp) => {
      const pic = want(`alien-${SPECIES_ID[sp]}.webp`);
      return `<span class="ne-spface" style="--c:${SPECIES_INFO[sp].tint}" title="${esc(SPECIES_INFO[sp].name)}">${pic ? `<img src="${pic}" alt="">` : ""}</span>`;
    };
    const faces = (list) => (list.length ? `<span class="ne-spfaces">${list.map(face).join("")}</span>` : `<span class="ne-spnone">none</span>`);
    const who = (seat) => `<span class="ne-spwho" style="--c:${color(seat)}"><i></i>${esc(nameOf(seat))}</span>`;
    const lane = (l) => `<li><span class="ne-spto">→ <b>${esc(m.stars[l.to].n)}</b></span><span class="ne-splen">${l.len === 3 ? "hyperlane" : `length ${l.len}`}</span>${l.owner !== null ? who(l.owner) : `<span class="ne-spopen">open</span>`}${l.comet ? `<em>comet: closed</em>` : ""}</li>`;
    const sightPics = s.sights.map((n) => { const pic = want(`sight-${SIGHT_FILE[n] ?? "cafe"}.webp`); return `<li>${pic ? `<img src="${pic}" alt="">` : ""}<b>${esc(n)}</b></li>`; }).join("");
    const t = s.travels;
    const kindPic = want(`${KIND_FILE[s.kind]}.webp`);
    const sp = s.species;
    const spPic = sp && want(`alien-${SPECIES_ID[sp.index]}.webp`);
    const spNote = sp ? (sp.waiting ? `One of them waits at the Spaceport to leave from here.` : sp.delivered ? `One of them has been flown home here.` : "") : "";
    return `<div class="ne-sphead">${kindPic ? `<img class="ne-spkind" src="${kindPic}" alt="">` : `<svg class="ne-spkind" viewBox="-26 -26 52 52" aria-hidden="true">${kindGlyph(s.kind, 14)}</svg>`}<div><b>${esc(s.name)}</b><span>${esc(s.kindName)} star · <i class="ne-spswatch" style="--t:${s.cluster.tint}"></i>${esc(s.cluster.name)}</span></div></div>
      ${s.homes.length ? `<p class="ne-sphome">Home of ${s.homes.map(who).join(" ")}</p>` : ""}
      ${sightPics ? `<small>Sights</small><ul class="ne-spsights">${sightPics}</ul>` : ""}
      <small>Lanes (${s.lanes.length})</small><ul class="ne-splanes">${s.lanes.map(lane).join("")}${s.wormhole !== null ? `<li><span class="ne-spto">→ <b>${esc(m.stars[s.wormhole].n)}</b></span><span class="ne-splen">wormhole, this round</span></li>` : ""}</ul>
      <small>Travels</small><p class="ne-spnums"><b>${t.total}</b> ${t.total === 1 ? "trip" : "trips"}: ${t.started} started, ${t.ended} ended, ${t.through} passed through</p>
      <small>Passengers</small><div class="ne-sppass">
        <span>Waiting here</span>${faces(s.waiting)}
        <span>Want to come here</span>${faces(s.wanting)}
        <span>Left from here</span><b>${s.departed}</b>
        <span>Delivered here</span><b>${s.arrived}</b></div>
      ${sp ? `<small>At home here</small><div class="ne-spspecies"><span class="ne-spface big" style="--c:${SPECIES_INFO[sp.index].tint}">${spPic ? `<img src="${spPic}" alt="">` : ""}</span><div><b>${esc(sp.name)}</b><p>${esc(sp.lore)}</p>${spNote ? `<p class="ne-spnote">${esc(spNote)}</p>` : ""}</div></div>` : ""}
      <p class="ne-dhint">Tap to close</p>`;
  }
  /** Where the panel sits: in the open middle, on the side away from the star (so the star and its cluster stay in view). */
  function starPanelPlace(star, turn) {
    const st = MAPS[view.map].stars[star];
    const x = 960 + (st.x - 960) * MAP_SCALE, y = 540 + (st.y - 540) * MAP_SCALE;
    const across = Math.abs(turn) % 180 === 90; // lying along the long side: its height runs left to right
    return across ? { x: x < 960 ? 1250 : 670, y: 540 } : { x: x < 960 ? 1210 : 710, y: y < 540 ? 600 : 480 };
  }
  /** Puts the panel in its place and turn (at the open, and again whenever the board's facing or the seats change). */
  function placeStarPanel(el, star, turn) {
    const at = starPanelPlace(star, turn);
    el.dataset.facing = String(turn);
    el.style.left = `${at.x}px`;
    el.style.top = `${at.y}px`;
    el.style.transform = `translate(-50%, -50%) rotate(${turn}deg)`;
  }
  function openStarPanel(star, e) {
    closeStarPanel(true);
    const p = boardPoint(e);
    const { turn, seat } = facingFor(p);
    const el = document.createElement("div");
    el.className = "ne-starpanel";
    el.dataset.star = String(star);
    const c = MAPS[view.map].clusters[MAPS[view.map].stars[star].k];
    el.style.setProperty("--c", c?.tint ?? "#FFE45C");
    el.innerHTML = starPanelHTML(star);
    placeStarPanel(el, star, turn);
    box.appendChild(el);
    clusterTap(star, { hold: true, sound: false });
    cue(info, "swish");
    if (reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    else el.animate([{ opacity: 0, transform: `translate(-50%, -50%) rotate(${turn}deg) scale(.6)` }, { opacity: 1, transform: `translate(-50%, -50%) rotate(${turn}deg) scale(1)` }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    starPanel = { star, el, rot: turn, seat, at: p, timer: setTimeout(() => closeStarPanel(), STAR_PANEL_MS) };
  }
  /**
   * The board turned or the seats changed while the panel is open (Klaus, E-200): it turns and moves as it would open
   * now. Facing a player, it keeps facing them (their plate's turn now); with that player gone it chooses again from
   * the tap, as at the open; facing the board's way, it follows the board. It glides there (the CSS transition, as the
   * company window's turn, E-135), at once with reduced motion.
   */
  function refaceStarPanel() {
    const sp = starPanel;
    const q = sp.seat !== null && seated(sp.seat) ? plates()[sp.seat] : null;
    const next = q && q.rot !== undefined ? { turn: q.rot, seat: sp.seat } : sp.seat !== null ? facingFor(sp.at) : { turn: rot, seat: null };
    sp.seat = next.seat;
    // The shorter way round (270° is -90°), so the glide never spins it the long way.
    let turn = next.turn;
    while (turn - sp.rot > 180) turn -= 360;
    while (turn - sp.rot < -180) turn += 360;
    if (turn === sp.rot) return;
    sp.rot = turn;
    placeStarPanel(sp.el, sp.star, turn);
  }
  function closeStarPanel(now = false) {
    if (!starPanel) return;
    const { el, timer } = starPanel;
    starPanel = null;
    clearTimeout(timer);
    clearCluster();
    if (now || reduced()) return void el.remove();
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished.then(() => el.remove(), () => el.remove());
  }

  // ---------- an event card tapped on a phone (Klaus, E-143): its card in the status box, a thicker border, 2 s ----------
  let markTimer = 0, marked = null;
  function markEvent(seat, which) {
    marked = { which, c: color(seat) };
    applyMark();
    clearTimeout(markTimer);
    markTimer = setTimeout(() => ((marked = null), applyMark()), TAP_LIGHT_MS);
  }
  /** Re-applied after every redraw of the panel, while it lasts. */
  function applyMark() {
    for (const c of box.querySelectorAll(".ne-ev[data-ev]")) {
      const on = marked?.which === c.dataset.ev;
      c.classList.toggle("ne-evmark", on);
      c.style.setProperty("--mark", on ? marked.c : "");
    }
  }

  // ---------- an event card tapped (Klaus, E-129): its stars, its lane, its cluster or the wormhole, 2 s ----------
  function eventTap(ev) {
    const m = MAPS[view.map];
    if (!ev || !m) return;
    const g = svg("g", { class: `ne-evtap k-${ev.kind}` });
    const ring = (i) => `<circle cx="${m.stars[i].x}" cy="${m.stars[i].y}" r="30"/>`;
    let sound;
    if (ev.kind === "wormhole") {
      // A gentle arch between its two ends, shimmering black and white, and water down a drain.
      const A = m.stars[ev.a], B = m.stars[ev.b];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y;
      const d = `M${A.x},${A.y} Q${mx - dy * 0.3},${my + dx * 0.3} ${B.x},${B.y}`;
      g.innerHTML = `<path class="arch dark" d="${d}"/><path class="arch light" d="${d}"/>${ring(ev.a)}${ring(ev.b)}`;
      sound = "drain";
    } else if (ev.kind === "comet") {
      const [a, b] = m.lanes[ev.lane];
      g.innerHTML = `<line class="lane" x1="${m.stars[a].x}" y1="${m.stars[a].y}" x2="${m.stars[b].x}" y2="${m.stars[b].y}"/>${ring(a)}${ring(b)}`;
      sound = "comet";
    } else if (ev.kind === "festival") {
      g.innerHTML = ring(ev.star);
      sound = "festival";
    } else if (ev.kind === "nebula") {
      const c = m.clusters[ev.cluster];
      g.innerHTML = `<ellipse class="haze" cx="${c.x}" cy="${c.y}" rx="${c.rx}" ry="${c.ry}"/>`;
      sound = "nebula";
    } else if (ev.kind === "flare") {
      // The Sun stars flare up (Klaus, E-135), with a crackling fire.
      g.innerHTML = sunStars(m).map((i) => `<circle class="sun" cx="${m.stars[i].x}" cy="${m.stars[i].y}" r="34"/>`).join("");
      sound = "fire";
    } else return;
    $(".ne-fx").appendChild(g);
    cue(info, sound, { volume: sound === "comet" ? 0.6 : 1 });
    setTimeout(() => g.remove(), TAP_LIGHT_MS);
  }

  // ---------- a passenger flung from a phone (Klaus, E-129, E-133; the platform's sling, games-service D-189) ----------
  /** The whole passenger card, as on the phone (E-133, E-144): portrait, name, fare, wish, who they are. */
  const shownCard = (c, { back } = {}) => {
    if (back || !c) return `<div class="ne-shown back"><i class="ne-smile"></i></div>`;
    const sp = SPECIES_INFO[c.species];
    const pic = want(`alien-${SPECIES_ID[c.species]}.webp`);
    // The passenger, as on the phone's card (Klaus, E-144): who they are, their wish in full, their fare; not the trip.
    const ab = SPECIES_ABOUT[c.species];
    return `<div class="ne-shown" style="--c:${sp?.tint ?? "#FFE45C"}"><div class="ne-shownpic">${pic ? `<img src="${pic}" alt="">` : ""}</div><b>${esc(sp?.name ?? "")}</b>
      <em class="ne-shownfare"><i class="ne-smile"></i> ${c.fare}</em>
      <div class="ne-shownwish"><b>${esc(sp?.traitShort ?? "")}</b><span>${esc(sp?.trait ?? "")}</span></div>
      <p class="ne-shownhome">${esc(homeText(MAPS[view?.map], c.species))}</p>
      ${ab ? `<p class="ne-shownlooks">${esc(ab.looks)}</p><p class="ne-shownmanner">“${esc(ab.manner)}”</p>` : ""}</div>`;
  };
  const sling = slingBoard(box, { render: (item, o) => shownCard(item, o), size: { w: SHOWN.w, h: SHOWN.h } });
  let shown = null; // the one card on the board: { el, seat }
  // A card half out at a seat's edge goes back if its phone falls silent (Klaus, E-144: one stayed stuck under a plate):
  // a drag sends many gestures a second, so 2.5 s without one means its end was lost.
  const slingQuiet = new Map();
  function slingGesture(seat, data) {
    sling.gesture(seat, data);
    clearTimeout(slingQuiet.get(seat));
    if (data && !data.end) slingQuiet.set(seat, setTimeout(() => !gone && sling.gesture(seat, { id: data.id, end: true }), 2500));
  }
  /** Where a flung card lands: in the open middle of the board, on the flinger's side (clear of the panels and plates), turned by the fling. */
  function landing(seat, turn) {
    const p = plates()[seat];
    if (!p) return null;
    // In the flinger's frame: sideways by the fling's direction (the turn is twice it), a little toward the flinger.
    const angle = (p.rot ?? 0) + turn;
    const r = ((p.rot ?? 0) * Math.PI) / 180, lx = (Math.max(-90, Math.min(90, turn / 2)) / 90) * SHOWN.side, ly = SHOWN.near;
    const a = (angle * Math.PI) / 180, hw = Math.abs(Math.cos(a)) * SHOWN.w / 2 + Math.abs(Math.sin(a)) * SHOWN.h / 2, hh = Math.abs(Math.sin(a)) * SHOWN.w / 2 + Math.abs(Math.cos(a)) * SHOWN.h / 2;
    const { x0, x1, y0, y1 } = SHOWN.area;
    const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    return { x: clamp(960 + lx * Math.cos(r) - ly * Math.sin(r), x0 + hw, x1 - hw), y: clamp(540 + lx * Math.sin(r) + ly * Math.cos(r), y0 + hh, y1 - hh), angle };
  }
  /** The card on the board goes up in a puff of smoke and sparkles, with a soft pop (E-133). */
  function puff() {
    const s = shown;
    shown = null;
    if (!s) return;
    const el = s.el;
    cue(info, "puff");
    if (reduced()) return void el.remove();
    const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), k = 1920 / (b.width || 1920);
    const cx = (r.left + r.width / 2 - b.left) * k, cy = (r.top + r.height / 2 - b.top) * k;
    const fx = document.createElement("div");
    fx.className = "ne-puff";
    fx.style.cssText = `left:${cx}px;top:${cy}px`;
    let parts = "";
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 110 + (i % 3) * 40;
      parts += `<i class="smoke" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;--d:${i * 25}ms"></i>`;
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, d = 170 + (i % 4) * 45;
      parts += `<b class="spark" style="--dx:${Math.round(Math.cos(a) * d)}px;--dy:${Math.round(Math.sin(a) * d)}px;--d:${(i % 4) * 40}ms"></b>`;
    }
    fx.innerHTML = parts;
    box.appendChild(fx);
    el.classList.add("popping");
    setTimeout(() => el.remove(), 380);
    setTimeout(() => fx.remove(), 1100);
  }
  /** Put a card on the board where it landed (or, for a board that opens late, where it would have). */
  function placeShown(seat, item, to) {
    const el = document.createElement("div");
    el.className = "ne-shownwrap";
    el.dataset.seat = String(seat);
    el.innerHTML = shownCard(item);
    placeCard(el, to);
    box.appendChild(el);
    shown = { el, seat };
    draggable(el, { ...to }, seat);
  }
  async function showPassenger(d) {
    const to = landing(d.seat, d.turn ?? 0);
    if (!to) return;
    // One card at a time (E-133): the one already there puffs away as the new one comes in.
    puff();
    const item = { species: d.species, from: d.from, to: d.to, fare: d.fare };
    await sling.fly(d.seat, { id: String(d.card), item, to });
    if (gone) return;
    puff(); // another may have landed meanwhile
    placeShown(d.seat, item, to);
  }
  const placeCard = (el, p) => (el.style.cssText = `left:${p.x}px;top:${p.y}px;transform:translate(-50%, -50%) rotate(${p.angle}deg)`);
  /** A shown card: a tap pops it; a drag moves it and turns it to read along the drag (its foot toward where it goes). */
  function draggable(el, pose, seat) {
    let down = null;
    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, from: { ...pose }, moved: false, last: { x: e.clientX, y: e.clientY } };
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener("pointermove", (e) => {
      if (!down || down.id !== e.pointerId) return;
      // Pointer moves are in screen pixels; the board is scaled to the screen.
      const k = 1920 / (box.getBoundingClientRect().width || 1920);
      const dx = (e.clientX - down.x) * k, dy = (e.clientY - down.y) * k;
      if (!down.moved && Math.hypot(dx, dy) < 10) return;
      down.moved = true;
      pose.x = Math.max(80, Math.min(1840, down.from.x + dx));
      pose.y = Math.max(80, Math.min(1000, down.from.y + dy));
      const sx = (e.clientX - down.last.x) * k, sy = (e.clientY - down.last.y) * k;
      if (Math.hypot(sx, sy) > 24) {
        // Readable for whoever it is pushed to: its foot points along the drag. The card turns there smoothly
        // (Klaus, E-144: it jumped), easing over about half a second; the place follows the finger at once.
        const aim = (Math.atan2(-sx, sy) * 180) / Math.PI;
        aimAngle = (aimAngle ?? pose.angle) + ((((aim - (aimAngle ?? pose.angle)) % 360) + 540) % 360) - 180;
        down.last = { x: e.clientX, y: e.clientY };
        turnLoop();
      }
      placeCard(el, pose);
    });
    let aimAngle = null, turning = 0, last = 0;
    /** Ease the angle toward the aim: a time constant of 0.17 s, so 95 % of the turn takes half a second. */
    function turnLoop() {
      if (turning) return;
      last = performance.now();
      const step = (t) => {
        const dt = Math.min(64, t - last);
        last = t;
        const left = aimAngle - pose.angle;
        if (!el.isConnected || Math.abs(left) < 0.3 || reduced()) {
          pose.angle = aimAngle;
          placeCard(el, pose);
          turning = 0;
          return;
        }
        pose.angle += left * (1 - Math.exp(-dt / 170));
        placeCard(el, pose);
        turning = requestAnimationFrame(step);
      };
      turning = requestAnimationFrame(step);
    }
    const up = (e) => {
      if (!down || down.id !== e.pointerId) return;
      const tap = !down.moved && e.type === "pointerup";
      down = null;
      if (!tap) return;
      if (shown?.el === el) puff();
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", (e) => e.stopPropagation());
  }

  // ---------- a company's details (Klaus, E-129): a double tap on its plate; a tap on the window closes it ----------
  let details = null; // { seat, el, plate }
  function detailsHTML(seat) {
    const c = view.companies.find((x) => x.seat === seat);
    if (!c) return "";
    const m = MAPS[view.map];
    const lanes = lanesOf(view, seat);
    const served = new Set([c.home, ...lanes.flatMap((id) => m.lanes[id].slice(0, 2))]);
    const clusters = new Set([...served].map((i) => m.stars[i].k));
    const first = view.phase === "orders" && view.dispatch[0] === seat;
    // Each module with a short line on what it does (Klaus, E-135).
    const mods = c.modules.map((mo) => `<li><i class="ne-mod" style="--m:url(${want(`module-${mo}.webp`) ?? ""})"></i> <b>${esc(MODULE_INFO[mo]?.name ?? mo)}</b><span class="ne-modtext">${esc(MODULE_INFO[mo]?.text ?? "")}</span></li>`).join("") || "<li>none yet</li>";
    const faces = c.delivered.map((d) => {
      const pic = want(`alien-${SPECIES_ID[d.species]}.webp`);
      return pic ? `<img src="${pic}" alt="" title="${esc(SPECIES_INFO[d.species].name)}">` : "";
    }).join("");
    const lane = (id) => laneName(m, id, esc);
    const lines = (view.last?.steps ?? []).filter((x) => x.seat === seat).flatMap((x) =>
      x.kind === "fly" ? (x.trips ?? []).map((t) => `flew ${esc(SPECIES_INFO[c.delivered.find((d) => d.id === t.card)?.species]?.name ?? "a passenger")}, +${t.smiles} Smiles`)
      : x.kind === "build" ? [x.won?.length ? `built ${x.won.map(lane).join(", ")}` : "built nothing", ...(x.lost ?? []).map((id) => `lost ${lane(id)}`)]
      : x.kind === "recruit" ? [recruitText(x)]
      : x.kind === "pass" ? ["passed, +1¢"] : [`fitted ${esc(MODULE_INFO[x.module]?.name ?? "a module")}`],
    );
    const status = view.phase === "orders" ? (c.locked ? "Ready" : "Choosing…") : view.phase === "over" ? (view.winners.includes(seat) ? "Winner" : "") : "";
    return `<div class="ne-dhead"><b>${esc(nameOf(seat))}</b>${first ? `<span><i class="ne-firsticon"></i> goes first</span>` : ""}${status ? `<em>${status}</em>` : ""}</div>
      <div class="ne-dnums"><span><i class="ne-smile"></i> ${c.smiles} Smiles</span><span><i class="ne-coinicon"></i> ${c.credits}¢</span><span><i class="ne-ticket"></i> ${c.hand} passengers</span></div>
      <div class="ne-dgrid"><div><small>Network</small><p>Home: <b>${esc(m.stars[c.home].n)}</b> · ${lanes.length} ${lanes.length === 1 ? "lane" : "lanes"} · ${served.size} ${served.size === 1 ? "star" : "stars"} · ${clusters.size} ${clusters.size === 1 ? "cluster" : "clusters"}</p>
        <small>Modules</small><ul>${mods}</ul></div>
        <div><small>Delivered (${c.delivered.length})</small><div class="ne-dfaces">${faces || "<p>nobody yet</p>"}</div>
        ${view.last ? `<small>Round ${view.last.round}</small><ul>${lines.map((l) => `<li>${l}</li>`).join("") || "<li>—</li>"}</ul>` : ""}</div></div>
      <p class="ne-dhint">Tap to close</p>`;
  }
  /** The plate's place and turn as a transform for the window (centred on the board) to grow from and shrink to. */
  function plateTransform(seat, plate, win = details?.el) {
    const p = plates()[seat];
    if (!p) return null;
    const pw = plate?.offsetWidth || 260, ph = plate?.offsetHeight || 100;
    // The window's height follows its content (E-143): scale by its own size.
    const w = win?.offsetWidth || 560, h = win?.offsetHeight || 560;
    return `translate(calc(-50% + ${p.x - 960}px), calc(-50% + ${p.y - 540}px)) rotate(${p.rot}deg) scale(${(pw / w).toFixed(3)}, ${(ph / h).toFixed(3)})`;
  }
  function openDetails(seat, plate) {
    // Another company's window: the open one shrinks back into its plate first, then this one grows (Klaus, E-135).
    const wait = closingUntil - performance.now();
    if (wait > 0) {
      const at = ++detailsTurn;
      return void setTimeout(() => at === detailsTurn && !gone && !details && openDetails(seat, plateOf(seat) ?? plate), wait + 20);
    }
    if (details) closeDetails(true);
    const el = document.createElement("div");
    el.className = "ne-details";
    el.dataset.seat = String(seat);
    el.style.setProperty("--c", color(seat));
    el.innerHTML = detailsHTML(seat);
    const final = `translate(-50%, -50%) rotate(${rot}deg)`;
    el.style.transform = final;
    box.appendChild(el);
    details = { seat, el, plate };
    plate.classList.add("ne-detailed");
    cue(info, "swish");
    const from = plateTransform(seat, plate);
    if (reduced() || !from) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    else el.animate([{ transform: from, opacity: 0.5 }, { transform: final, opacity: 1 }], { duration: DETAILS_MS, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  let detailsTurn = 0, closingUntil = 0;
  function closeDetails(now = false) {
    if (!details) return;
    const { el, seat, plate } = details;
    details = null;
    const done = () => (el.remove(), plate?.classList.remove("ne-detailed"));
    if (now) return done();
    cue(info, "swishBack");
    closingUntil = performance.now() + (reduced() ? 200 : DETAILS_MS * 0.8);
    const to = plateTransform(seat, plate, el);
    if (reduced() || !to) return void el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished.then(done, done);
    el.animate([{ transform: el.style.transform, opacity: 1 }, { transform: to, opacity: 0.4 }], { duration: DETAILS_MS * 0.8, easing: "cubic-bezier(.6,0,.8,.4)" }).finished.then(done, done);
  }


  // ---------- the light show of a random first pick (Klaus, E-133; Copper Pipes' E-098 and E-101) ----------
  let drawShown = "", drawingNow = false, litSeat = null, litFinal = false;
  /** Who goes first is being drawn: the rules hold round 1 for it, or this board's light show still runs. */
  const drawing = () => view.phase === "drawing" || drawingNow;
  /** The light show's light on the plates: the plate lit now, and the company drawn once it stops there. */
  function light() {
    if (litSeat === null) return;
    for (const p of box.querySelectorAll(".kit-plates > .kit-plate")) p.classList.toggle("ne-lit", plateSeat(p) === litSeat);
    plateOf(litSeat)?.classList.toggle("ne-chosen", litFinal);
  }
  /**
   * The light jumps from plate to plate in the players' colours with a tick each, slowing down, and stops on the company
   * drawn with a chime; then the first company's marker lands there. Every board shows the same (drawSteps from the
   * rules' seed). With people at the table the rules hold round 1 meanwhile (phase drawing); AI players alone wait for
   * it (whenIdle). Reduced motion: only the plate drawn, fading in. A chosen first company gets a sparkle, no show.
   */
  async function showDraw(dr) {
    if (!dr || !view) return;
    const key = `${dr.seed}:${dr.seat}`;
    if (drawShown === key) return;
    drawShown = key;
    if (!dr.random) return void setTimeout(() => sparkle(plateAt(dr.seat), dr.seat, 9), 50);
    drawingNow = true;
    render();
    try {
      const steps = drawSteps(dr, view.order);
      const fast = reduced();
      const t0 = performance.now();
      for (const st of fast ? steps.slice(-1) : steps) {
        const left = st.at - (performance.now() - t0);
        if (left > 0) await new Promise((r) => setTimeout(r, left));
        if (gone) return;
        litSeat = st.seat;
        litFinal = !!st.final;
        light();
        if (st.final) {
          cue(info, "drawn");
          sparkle(plateAt(st.seat), st.seat, 9);
        } else cue(info, "tick");
      }
      await new Promise((r) => setTimeout(r, fast ? 400 : 900));
    } finally {
      drawingNow = false;
      litSeat = null;
      for (const p of box.querySelectorAll(".kit-plates > .kit-plate")) p.classList.remove("ne-lit", "ne-chosen");
      if (!gone) {
        render();
        releaseIdle();
      }
    }
  }

  function render(full = true) {
    if (!view || !info || gone) return;
    rot = ROT[info.frontEdge] ?? info.rotation ?? 0;
    box.dataset.facing = String(rot);
    drawMap();
    if (full || !running) drawLanes();
    drawHighlights();
    renderPanels();
    seatPlates(box, { ...info, seatPositions: plates() }, (seat) => plateText(seat), { active: null });
    for (const p of box.querySelectorAll(".kit-plates > .kit-plate")) {
      const seat = plateSeat(p);
      if (seat !== undefined && seat !== null) p.dataset.neSeat = String(seat);
    }
    box.classList.toggle("ne-choosing", view.phase === "starter" && !!info.boardControl);
    light();
  }

  return {
    update(v, events, i) {
      const before = view;
      view = v;
      info = i;
      for (const e of events ?? []) {
        if (e.name === "point") e.data.flare ? eventTap({ kind: "flare" }) : e.data.network ? network(e.data.seat) : point(e.data.seat, e.data.star, e.data.to, e.data.lanes);
        else if (e.name === "show") showPassenger(e.data);
        else if (e.name === "hide") puff();
        else if (e.name === "started") showDraw(e.data);
        else if (e.name === "locked") cue(info, "ready");
        else if (["reveal", "dispatch", "roundEnd", "round", "final"].includes(e.name)) {
          if (e.name === "reveal") prevEvent = before?.event ?? null;
          if (e.name === "dispatch") for (const id of e.data.won ?? []) pending.add(id);
          queue.push(e);
        }
      }
      sling.info(info);
      if (!before && v.draw?.random && v.round <= 1 && v.phase !== "over" && !(events ?? []).some((e) => e.name === "started")) showDraw(v.draw);
      render(!running);
      if (starPanel) {
        if (MAPS[v.map]?.stars[starPanel.star]) {
          starPanel.el.innerHTML = starPanelHTML(starPanel.star);
          refaceStarPanel();
        } else closeStarPanel(true);
      }
      if (details) {
        details.el.innerHTML = detailsHTML(details.seat);
        // It turns with the board's facing (the orientation buttons) while open (E-135).
        details.el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
      }
      if (winEl) winEl.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
      // A board opened after the end announces the winner once.
      if (!before && v.phase === "over" && !queue.length) setTimeout(showWin, 400);
      // Taken back while this board missed the event: it goes too.
      if (shown && !v.shown) puff();
      if (queue.length) pump();
      else endWhenShown();
    },
    /**
     * The platform's live gestures: a passenger being flung from a phone (the sling's drags, E-129), or a phone's event
     * card tapped (E-143): the same card here, marked in the player's colour.
     */
    gesture: (seat, data) => (data?.id === "ne-ev:now" || data?.id === "ne-ev:next" ? markEvent(seat, data.id.slice(6)) : slingGesture(seat, data)),
    whenIdle: () => (busy() ? new Promise((r) => idleWaiters.push(r)) : Promise.resolve()).then(aiThink),
    destroy() {
      gone = true;
      clearTimeout(gaugeTimer);
      sling.destroy();
      while (idleWaiters.length) idleWaiters.shift()();
      root.innerHTML = "";
    },
  };
}
