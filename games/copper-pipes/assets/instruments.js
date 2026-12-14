// Copper Pipes' board instruments (E-107): on the east side of the hex, between the hex and the east seat plate, one
// copper pipe from the hex's south-east rim feeds either the player scales (a horizontal glass tube per player or team,
// in table order, filled to the points or the pipe length, with a lamp in the side's colour while that side can still place and the
// number on an enamel dial) or the pile thermometer (mercury to the fittings in the pile, under a cast copper "PILE"
// sign). A tap switches them; a brass PILE · PLAYERS lever plate shows which is on. With one player both stand side by
// side. Nothing here moves with the board's facing: on a board facing north only the text turns, in place.
//
// Geometry (pure, in the 1920 × 1080 board's pixels) for board.js and the clearance tests, and the SVG markup.
import { CELLS, cellXY, NEIGHBOURS, portXY } from "/games/copper-pipes/assets/geometry.js";

const R = 52, CX = 960, CY = 540;
const f = (x) => (Math.round(x * 10) / 10).toString();

// ---------- the one pipe to the map ----------

/** The rim ports (middles of the outer cells' open sides) on the board, by angle (degrees clockwise from east). */
export const RIM_PORTS = (() => {
  const out = [];
  CELLS.forEach((_, cell) => {
    for (let side = 0; side < 6; side++) {
      if (NEIGHBOURS[cell][side] >= 0) continue;
      const [x, y] = cellXY(cell, R), [px, py] = portXY(side, R);
      const a = Math.round((((Math.atan2(y + py, x + px) * 180) / Math.PI + 360) % 360) * 1000) / 1000;
      out.push({ angle: a, cell, side, x: CX + x + px, y: CY + y + py });
    }
  });
  return out.sort((a, b) => a.angle - b.angle);
})();
/** The south-east rim's outward normal (30° below east) and a point on its outer edge (the brass rim's corner). */
const N = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
const RIM_E = [CX + 8.2 * R, CY];
/** A point midway between two rim ports, carried out along the normal to the rim's outer edge. */
function joinBetween(a0, a1) {
  const p = RIM_PORTS.find((q) => Math.abs(q.angle - a0) < 0.5), q = RIM_PORTS.find((r) => Math.abs(r.angle - a1) < 0.5);
  const m = [(p.x + q.x) / 2, (p.y + q.y) / 2];
  const t = N[0] * (RIM_E[0] - m[0]) + N[1] * (RIM_E[1] - m[1]);
  return [m[0] + t * N[0], m[1] + t * N[1]];
}
/**
 * Where the pipe may join the rim, in order of preference: midway between the ports at 33.7° and 40.9° (no table uses
 * the first for an inlet, only 7 players the second), else one port gap up, between 26.3° and 33.7°.
 */
export const JOINS = [joinBetween(33.67, 40.893), joinBetween(26.33, 33.67)];
/** How far an inlet valve's middle must be from the join (the valve's 15, the flange's half length 15, and 6). */
export const JOIN_CLEAR = 36;
/** The join for a table, from its inlet valves' middles: the first place clear of every valve. */
export function joinFor(valves) {
  return JOINS.find(([x, y]) => valves.every(([vx, vy]) => Math.hypot(vx - x, vy - y) >= JOIN_CLEAR)) ?? JOINS[0];
}
/** The pipe's level run, the same for every table, and its elbow below a join. */
export const MAIN_Y = 776;
export const PIPE_W = 16;
export function elbowOf([x, y]) {
  const L = (MAIN_Y - y) / N[1];
  return [x + N[0] * L, MAIN_Y];
}
/** The brass union on the level run (it stays when the instrument switches): from x0 to x1. */
export const UNION = { x0: 1396, x1: 1420 };

// ---------- the player scales ----------

/** A tube's parts: the glass `th` high; a strip of ticks under it; `gap` between one tube's ticks and the next tube. */
export const TUBE = { players: { th: 24, gap: 26 }, teams: { th: 34, gap: 28 } };
const STRIP = 12; // the tick strip under a tube, with its 3 px gap
const HEAD = 26, FOOT = 9; // the frame's band with the scale's numbers, and its foot

/**
 * The scales' layout for `n` tubes: the frame grows with the tubes, centred on the hex's middle line, and the top and
 * bottom tubes keep 1.5 gaps to the panel's edge (Klaus: a wider margin than the mockup's). `solo`: the one-player
 * version beside the thermometer (no colour wheel, the tube shorter).
 */
export function scalesLayout(n, { teams = false, solo = false } = {}) {
  const { th, gap } = teams ? TUBE.teams : TUBE.players;
  const margin = Math.round(1.5 * gap);
  const step = th + STRIP + gap;
  const block = n * (th + STRIP) + (n - 1) * gap;
  const top0 = CY - block / 2;
  const ys = Array.from({ length: n }, (_, i) => top0 + th / 2 + i * step);
  const panelTop = top0 - margin, panelBot = top0 + block + margin;
  const fx0 = solo ? 1520 : 1430, fx1 = solo ? 1740 : 1712;
  const hx = fx0 + 19;
  const tx0 = solo ? fx0 + 40 : fx0 + 60, tx1 = fx1 - 84;
  return {
    n, th, gap, margin, step, ys, teams, solo,
    fx0, fx1, top: panelTop - HEAD, bot: panelBot + FOOT, panelTop, panelBot,
    hx, vx: hx + 21, tx0, tx1, lx: tx1 + 20, nx: tx1 + 56,
    // The pipe comes in at the side when its level run is inside the frame; else it rises into the frame's foot.
    inside: MAIN_Y <= panelBot - 14 && MAIN_Y >= panelTop + 14,
  };
}

// ---------- the pile thermometer ----------
export function thermoLayout({ solo = false } = {}) {
  const cx = solo ? 1452 : 1580, w = 112;
  const bot = MAIN_Y + 48, top = bot - 520;
  return { cx, x0: cx - w / 2, x1: cx + w / 2, top, bot, bx: cx - 24, gw: 20, tubeTop: top + 40, tubeBot: bot - 90, nx: cx + 30, sign: { w: 124, h: 44, y0: top - 54 } };
}

/** The lever plate, under whichever instrument is on (it slides with the switch). */
export const LEVER = { w: 224, h: 38, cx: 1584, gap: 12 };
export const leverY = (show, n, teams) => (show === "thermo" ? thermoLayout().bot : scalesLayout(n, { teams }).bot) + LEVER.gap;

/**
 * Every part of the instruments for a table, as boxes on the board (for the clearance tests): the frame or case, the
 * sign, the lever plate in both places, the pipe's runs. The stub from the rim and its flange touch the rim by design.
 */
export function instrumentBoxes(n, { teams = false, valves = [] } = {}) {
  const solo = n === 1;
  const sides = teams ? n / 2 : n;
  const join = joinFor(valves), el = elbowOf(join);
  const S = scalesLayout(sides, { teams, solo }), T = thermoLayout({ solo });
  const out = [];
  out.push({ what: "the scales' frame", x0: S.fx0, y0: S.top, x1: S.fx1, y1: S.bot });
  out.push({ what: "the thermometer's case", x0: T.x0, y0: T.top, x1: T.x1, y1: T.bot });
  out.push({ what: "the PILE sign", x0: T.cx - T.sign.w / 2 - 2, y0: T.sign.y0 - 2, x1: T.cx + T.sign.w / 2 + 2, y1: T.top + 14 });
  if (!solo) for (const show of ["scales", "thermo"]) {
    const y = leverY(show, sides, teams);
    out.push({ what: `the lever plate (${show})`, x0: LEVER.cx - LEVER.w / 2, y0: y, x1: LEVER.cx + LEVER.w / 2, y1: y + LEVER.h + 6 });
  }
  const h = PIPE_W / 2 + 6;
  const far = solo ? T.bx : Math.max(S.hx, T.bx);
  out.push({ what: "the pipe's level run", x0: el[0] - h, y0: MAIN_Y - h, x1: far + h, y1: MAIN_Y + h, pipe: true });
  if (!S.inside) out.push({ what: "the riser into the scales", x0: S.hx - 8, y0: Math.min(S.bot, MAIN_Y), x1: S.hx + 8, y1: MAIN_Y + 8, pipe: true });
  return { join, elbow: el, boxes: out };
}

// ---------- what the instruments show ----------

/** A player colour mixed 40 % towards dark brass #4a3820 (the tubes' liquid: muted, no glow). */
export function mute(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return "#7a6a50";
  const B = [0x4a, 0x38, 0x20];
  return "#" + [0, 1, 2].map((i) => Math.round(parseInt(m[1].slice(2 * i, 2 * i + 2), 16) * 0.6 + B[i] * 0.4).toString(16).padStart(2, "0")).join("");
}
/** A colour mixed towards white (t 0..1) or, with a negative t, towards black: the lamp's glass (E-108). */
export function tint(hex, t) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return t > 0 ? "#fff3cf" : "#3a2410";
  const to = t > 0 ? 255 : 0, k = Math.abs(t);
  return "#" + [0, 1, 2].map((i) => Math.round(parseInt(m[1].slice(2 * i, 2 * i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, "0")).join("");
}
/** A seat's lamp: lit while the game is on, its front runs and it holds a fitting (so it can still place). */
export const lampLit = (v, seat) => v.phase !== "over" && v.fronts[seat]?.status === "running" && (v.handCounts?.[seat] ?? 0) > 0;
/**
 * The scales' rows from a view, in table order: one per player, or with teams one per team (its first partner in
 * table order above), with its value (points, team points; in Last front running the pipe length, a team's added up),
 * its colours, whether its lamp is lit (a team's while either partner's is) and whether a front of it burst.
 */
export function rowsOf(v, color) {
  const survival = v.mode === "survival";
  const value = (x) => (survival ? v.fronts[x].len : v.teams ? v.sideScores[x] : v.scores[x]);
  const rows = [];
  for (const seat of v.order) {
    const key = v.teams ? `t${v.team[seat]}` : `s${seat}`;
    let row = rows.find((r) => r.key === key);
    if (!row) rows.push((row = { key, seats: [], mark: v.teams ? v.teamMark?.[seat] ?? "" : "" }));
    row.seats.push(seat);
  }
  for (const r of rows) {
    r.value = survival ? r.seats.reduce((n, x) => n + value(x), 0) : value(r.seats[0]);
    r.colors = r.seats.map((x) => mute(color(x)));
    r.lampColors = r.seats.map((x) => color(x)); // the lamp glows in the player's own colour, not muted (E-108)
    r.lit = r.seats.some((x) => lampLit(v, x));
    r.burst = r.seats.some((x) => v.fronts[x].status === "burst");
  }
  return rows;
}
/** Which tubes lead (E-109): those showing the highest number, none while every number is 0. */
export function leaders(shown) {
  const top = Math.max(0, ...shown);
  return shown.map((v) => top > 0 && v === top);
}
/** The pile at the first deal: every fitting but the hands (60 fittings, E-086). */
export const pileStart = (v) => Math.max(1, 60 - v.order.length * (v.handSize ?? 3));

/**
 * The scales' full value (E-107): fixed for the mode and the number of sides, so that a game nearly never changes it:
 * the 99th percentile of the highest value at the end of 2000 simulated games per line (scripts/pipes-scale.ts),
 * rounded up to 10. A value beyond it steps the scale up by 20 (animated) until it fits, and the scale never shrinks.
 * `SCALE[kind][sides]`; kinds: points (Boiler on), flat (no Boiler), teams, teamsFlat (team points by number of teams),
 * survival (pipe length; a team's two pipes count double).
 */
export const SCALE = {
  points: { 1: 110, 2: 130, 3: 120, 4: 120, 5: 110, 6: 110, 7: 90, 8: 90 },
  flat: { 1: 130, 2: 100, 3: 80, 4: 70, 5: 60, 6: 50, 7: 50, 8: 50 },
  teams: { 2: 150, 3: 140, 4: 100 },
  teamsFlat: { 2: 100, 3: 80, 4: 60 },
  survival: { 1: 60, 2: 60, 3: 50, 4: 50, 5: 40, 6: 40, 7: 40, 8: 40 },
};
export const SCALE_STEP = 20;
export function scaleKind(v) {
  if (v.mode === "survival") return "survival";
  const flat = v.boiler === false;
  return v.teams ? (flat ? "teamsFlat" : "teams") : flat ? "flat" : "points";
}
/** The scale for a view: the fixed full value, or stepped up past the highest value shown so far (`seen`). */
export function scaleFor(v, seen) {
  const n = v.order.length, kind = scaleKind(v);
  let max = kind === "survival" ? SCALE.survival[n] * (v.teams ? 2 : 1) : SCALE[kind][v.teams ? n / 2 : n];
  max ??= 100;
  while (seen > max) max += SCALE_STEP;
  return max;
}
/** The scale's numbers: every 10, 20 or 50, so that neighbours stay at least 34 px apart on a tube `len` long. */
export function labelStep(max, len) {
  return [5, 10, 20, 25, 50, 100].find((s) => (len * s) / max >= 34) ?? 100;
}

// ---------- SVG ----------

const rivet = (x, y, r = 3.4) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.3)}" r="${f(r * 0.35)}" fill="#fff3cf" opacity=".7"/>`;
/** Text that turns in place (about its own middle) on a board facing north: class cp-t, turned by board.js. */
export const text = (cls, x, y, str, size, extra = "") =>
  `<g class="cp-t" data-cx="${f(x)}" data-cy="${f(y - size * 0.35)}"><text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="middle" ${extra}>${str}</text></g>`;

export const DEFS = `<linearGradient id="cpi-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d28b"/><stop offset=".45" stop-color="#a8752f"/><stop offset=".7" stop-color="#e6b864"/><stop offset="1" stop-color="#6d4517"/></linearGradient>
  <linearGradient id="cpi-brassV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc9c"/><stop offset=".5" stop-color="#c9963f"/><stop offset="1" stop-color="#7a4f1a"/></linearGradient>
  <linearGradient id="cpi-brassH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a4f1a"/><stop offset=".35" stop-color="#f3d28b"/><stop offset=".6" stop-color="#c9963f"/><stop offset="1" stop-color="#6d4517"/></linearGradient>
  <linearGradient id="cpi-copperV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a210f"/><stop offset=".3" stop-color="#e59a6a"/><stop offset=".5" stop-color="#b8653a"/><stop offset="1" stop-color="#4a210f"/></linearGradient>
  <linearGradient id="cpi-copperH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a210f"/><stop offset=".25" stop-color="#e59a6a"/><stop offset=".45" stop-color="#b8653a"/><stop offset="1" stop-color="#4a210f"/></linearGradient>
  <linearGradient id="cpi-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".22" stop-color="#fff" stop-opacity=".07"/><stop offset=".75" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
  <linearGradient id="cpi-glassV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".25" stop-color="#fff" stop-opacity=".06"/><stop offset=".75" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
  <linearGradient id="cpi-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".28"/></linearGradient>
  <linearGradient id="cpi-mercury" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6c7378"/><stop offset=".3" stop-color="#f4f7f9"/><stop offset=".55" stop-color="#b9c1c6"/><stop offset="1" stop-color="#4b5257"/></linearGradient>
  <radialGradient id="cpi-bulb" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#c5ccd1"/><stop offset=".8" stop-color="#5d656b"/><stop offset="1" stop-color="#2d3236"/></radialGradient>
  <radialGradient id="cpi-enamel" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#3b2a18"/><stop offset="1" stop-color="#130c06"/></radialGradient>
  <radialGradient id="cpi-lampOff" cx=".42" cy=".38" r=".65"><stop offset="0" stop-color="#5a4a38"/><stop offset=".55" stop-color="#2a1f15"/><stop offset="1" stop-color="#120c07"/></radialGradient>
  <filter id="cpi-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".7"/></filter>
  <filter id="cpi-patina" x="-20%" y="-40%" width="140%" height="180%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feGaussianBlur in="d" stdDeviation="1.6" result="b"/><feFlood flood-color="#3f8f7c" flood-opacity=".85"/><feComposite in2="b" operator="in"/></filter>`;
/** The cast copper texture (Higgsfield, E-107) as a pattern; `href` from the board's asset URL. */
export const copperPattern = (href) => `<pattern id="cpi-castCu" patternUnits="userSpaceOnUse" width="192" height="128"><image href="${href}" width="192" height="128"/></pattern>
  <linearGradient id="cpi-cuShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2b0" stop-opacity=".28"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0802" stop-opacity=".45"/></linearGradient>
  <linearGradient id="cpi-cuFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0c4" stop-opacity=".45"/><stop offset="1" stop-color="#ffe0c4" stop-opacity=".05"/></linearGradient>`;

/** The pipe from the rim: a flange flush on the rim, a stub along the rim's normal, an elbow, the level run to `x1`. */
export function feedSVG(join, x1, { union = true } = {}) {
  const [x0, y0] = join, [ex, ey] = elbowOf(join), h = PIPE_W;
  const d = `M${f(x0)} ${f(y0)} L${f(ex)} ${f(ey)} L${f(x1)} ${f(ey)}`;
  let s = `<path d="${d}" fill="none" stroke="#2a1206" stroke-width="${h + 3}" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#b8653a" stroke-width="${h}" stroke-linejoin="round"/>
    <path d="M${f(x0 + 2)} ${f(y0 - 4)} L${f(ex)} ${f(ey - 5)} L${f(x1)} ${f(ey - 5)}" fill="none" stroke="#f0b088" stroke-width="2.4" stroke-linejoin="round" opacity=".75"/>
    <circle cx="${f(ex)}" cy="${f(ey)}" r="${h / 2 + 3}" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.3"/>`;
  s += `<g transform="translate(${f(x0 + 2)} ${f(y0 + 1)}) rotate(-60)"><rect x="-6" y="-15" width="13" height="30" rx="3" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.4"/>${rivet(0, -10.5, 2.4)}${rivet(0, 10.5, 2.4)}</g>`;
  if (union) s += `<rect class="cpi-union" x="${UNION.x0}" y="${MAIN_Y - h / 2 - 6}" width="16" height="${h + 12}" rx="2" fill="url(#cpi-brassV)" stroke="#3b2508" stroke-width="1.3"/>
    <rect x="${UNION.x0 + 16}" y="${MAIN_Y - h / 2 - 2}" width="8" height="${h + 4}" fill="url(#cpi-brassH)" stroke="#3b2508" stroke-width="1"/>`;
  return s;
}
const hpipe = (x0, x1, y, h = 16) => `<rect x="${f(Math.min(x0, x1))}" y="${f(y - h / 2)}" width="${f(Math.abs(x1 - x0))}" height="${h}" fill="url(#cpi-copperH)" stroke="#2a1206" stroke-width="1.2"/>`;
const vpipe = (x, y0, y1, w = 16) => `<rect x="${f(x - w / 2)}" y="${f(Math.min(y0, y1))}" width="${w}" height="${f(Math.abs(y1 - y0))}" rx="${w / 2 - 1}" fill="url(#cpi-copperV)" stroke="#2a1206" stroke-width="1.3"/>`;

/** From `x` on the level run into the scales: in at the header's side, or along under the frame and up into its foot. */
export function linkScalesSVG(L, x) {
  if (L.inside) return hpipe(x, L.fx0 - 2, MAIN_Y);
  return hpipe(x, L.hx, MAIN_Y) + vpipe(L.hx, L.panelBot - 2, MAIN_Y + 8) + `<circle cx="${L.hx}" cy="${MAIN_Y}" r="${PIPE_W / 2 + 3}" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.3"/>`;
}
/** From `x` on the level run into the thermometer's bulb. */
export const linkThermoSVG = (T, x) => hpipe(x, T.bx - 24, MAIN_Y);

/**
 * The scales (static parts; board.js sets the liquid, the numbers, the lamps and the scale). `rows` give each tube's
 * colours and team mark; `unit` is "PTS" or "PIPE"; the pipe from the level run comes in at the header.
 */
export function scalesSVG(L, rows) {
  let s = `<g filter="url(#cpi-shadow)"><rect x="${L.fx0}" y="${f(L.top)}" width="${L.fx1 - L.fx0}" height="${f(L.bot - L.top)}" rx="14" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="2.5"/>
    <rect x="${L.fx0 + 9}" y="${f(L.panelTop)}" width="${L.fx1 - L.fx0 - 18}" height="${f(L.panelBot - L.panelTop)}" rx="8" fill="#1c140d" stroke="#3b2508" stroke-width="2"/></g>`;
  for (let k = 0; k <= 7; k++) s += rivet(L.fx0 + 14 + ((L.fx1 - L.fx0 - 28) * k) / 7, L.bot - 4.5, 2.8);
  for (const x of [L.fx0 + 12, L.fx1 - 12]) s += rivet(x, L.top + 12, 3);
  s += `<g class="cpi-labels"></g>`; // the scale's numbers (board.js)
  s += text("cpi-eng cpi-unit", L.fx1 - 28, L.top + 17, "PTS", 10, `style="font-size:10px"`);
  // The header: the pipe comes in at the side, or rises into the frame's foot.
  const hy0 = L.ys[0] - 14, hy1 = L.inside ? Math.max(L.ys.at(-1), MAIN_Y) + 14 : L.panelBot;
  if (L.inside) s += hpipe(L.fx0 - 2, L.hx, MAIN_Y);
  s += vpipe(L.hx, hy0, hy1);
  if (L.inside) s += `<circle cx="${L.hx}" cy="${MAIN_Y}" r="11" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.3"/>`;
  else s += `<rect x="${L.hx - 11}" y="${f(L.panelBot - 3)}" width="22" height="9" rx="2" fill="url(#cpi-brassV)" stroke="#3b2508" stroke-width="1.2"/>`;
  rows.forEach((r, i) => {
    const y = L.ys[i], TH = L.th, c0 = r.colors[0];
    s += `<g class="cpi-tube" data-i="${i}">`;
    const branchTo = L.solo ? L.tx0 - 7 : L.tx0;
    s += `<rect x="${L.hx + 6}" y="${f(y - 5)}" width="${f(branchTo - L.hx - 6)}" height="10" fill="url(#cpi-copperH)" stroke="#2a1206" stroke-width="1"/>`;
    s += `<rect x="${L.hx - 9}" y="${f(y - 7)}" width="18" height="14" rx="3" fill="url(#cpi-brassV)" stroke="#3b2508" stroke-width="1"/>`;
    if (r.mark) s += `<rect x="${L.vx - 10}" y="${f(y - 10)}" width="20" height="20" rx="4" fill="#1b1407" stroke="#c9963f" stroke-width="1.5"/>` + text("cpi-chip", L.vx, y + 5, r.mark, 13);
    else if (!L.solo) {
      const sp = [0, 60, 120].map((a) => { const t = (a * Math.PI) / 180; return `<line x1="${f(L.vx - 7 * Math.cos(t))}" y1="${f(y - 7 * Math.sin(t))}" x2="${f(L.vx + 7 * Math.cos(t))}" y2="${f(y + 7 * Math.sin(t))}" stroke="${c0}" stroke-width="2.2" stroke-linecap="round"/>`; }).join("");
      s += `<circle cx="${L.vx}" cy="${f(y)}" r="9" fill="#241a12" stroke="${c0}" stroke-width="2.6"/>${sp}<circle cx="${L.vx}" cy="${f(y)}" r="2.6" fill="${c0}"/>`;
    }
    // The tick strip (ticks drawn by board.js for the scale), the glass, the liquid (its width set by board.js).
    s += `<rect x="${L.tx0}" y="${f(y + TH / 2 + 3)}" width="${L.tx1 - L.tx0}" height="9" rx="2" fill="url(#cpi-brassV)" stroke="#3b2508" stroke-width="1"/><g class="cpi-ticks" data-y="${f(y + TH / 2 + 3)}"></g>`;
    s += `<rect x="${L.tx0}" y="${f(y - TH / 2)}" width="${L.tx1 - L.tx0}" height="${TH}" rx="${TH / 2}" fill="#0d0907" stroke="#7d6a52" stroke-width="1.5"/>`;
    const lx = L.tx0 + 4, lh = TH - 8, ly = y - TH / 2 + 4;
    s += `<clipPath id="cpi-lq-${i}"><rect class="cpi-level" x="${lx}" y="${f(ly)}" width="0" height="${lh}" rx="${lh / 2}"/></clipPath><g clip-path="url(#cpi-lq-${i})">`;
    if (r.colors.length === 2) s += `<rect x="${lx}" y="${f(ly)}" width="${L.tx1 - L.tx0}" height="${lh / 2}" fill="${r.colors[0]}"/><rect x="${lx}" y="${f(ly + lh / 2)}" width="${L.tx1 - L.tx0}" height="${lh / 2}" fill="${r.colors[1]}"/><line x1="${lx}" y1="${f(ly + lh / 2)}" x2="${L.tx1}" y2="${f(ly + lh / 2)}" stroke="#000" stroke-opacity=".35" stroke-width="1"/>`;
    else s += `<rect x="${lx}" y="${f(ly)}" width="${L.tx1 - L.tx0}" height="${lh}" fill="${c0}"/>`;
    s += `<rect x="${lx}" y="${f(ly)}" width="${L.tx1 - L.tx0}" height="${lh}" fill="url(#cpi-shade)"/></g>`;
    s += `<rect x="${L.tx0}" y="${f(y - TH / 2)}" width="${L.tx1 - L.tx0}" height="${TH}" rx="${TH / 2}" fill="url(#cpi-glass)" stroke="#d8c8a8" stroke-opacity=".5" stroke-width="1.2"/>`;
    s += `<rect x="${L.tx0 + 14}" y="${f(y - TH / 2 + 4)}" width="${L.tx1 - L.tx0 - 28}" height="3" rx="1.5" fill="#fff" opacity=".3"/>`;
    const cx = L.tx1 - 30;
    s += `<path class="cpi-crack" d="M${cx} ${f(y - 10)} l4 6 -6 4 5 5 -3 6 M${cx + 1} ${f(y)} l8 -3 M${cx - 1} ${f(y + 4)} l-7 3" fill="none" stroke="#fffaf0" stroke-width="1.4" opacity="0" stroke-linecap="round"/>`;
    for (const x of [L.tx0 - 7, L.tx1 - 5]) s += `<rect x="${x}" y="${f(y - TH / 2 - 4)}" width="12" height="${TH + 8}" rx="3" fill="url(#cpi-brassH)" stroke="#3b2508" stroke-width="1.2"/>`;
    // The lamp: dark glass, and the lit glass over it (board.js fades it), in the player's colour; a team's lamp in
    // both partners' colours, one half each (E-108).
    const lc = r.lampColors ?? [null];
    lc.forEach((c, k) => {
      s += `<radialGradient id="cpi-lampOn-${i}-${k}" cx=".42" cy=".38" r=".65"><stop offset="0" stop-color="${tint(c, 0.85)}"/><stop offset=".3" stop-color="${tint(c, 0.35)}"/><stop offset=".75" stop-color="${c ?? "#e88a12"}"/><stop offset="1" stop-color="${tint(c, -0.55)}"/></radialGradient>`;
    });
    s += `<filter id="cpi-lampGlow-${i}" x="-200%" y="-200%" width="500%" height="500%"><feMorphology in="SourceAlpha" operator="dilate" radius="2" result="d"/><feGaussianBlur in="d" stdDeviation="6" result="b"/><feFlood flood-color="${lc[0] ?? "#ffb030"}" flood-opacity=".95"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    const R = 8.6, cy = f(y);
    const glass = lc.length === 2
      ? `<path d="M${L.lx} ${f(y - R)} A${R} ${R} 0 0 0 ${L.lx} ${f(y + R)} Z" fill="url(#cpi-lampOn-${i}-0)"/><path d="M${L.lx} ${f(y - R)} A${R} ${R} 0 0 1 ${L.lx} ${f(y + R)} Z" fill="url(#cpi-lampOn-${i}-1)"/><circle cx="${L.lx}" cy="${cy}" r="${R}" fill="none" stroke="#1b1006" stroke-width="1"/>`
      : `<circle cx="${L.lx}" cy="${cy}" r="${R}" fill="url(#cpi-lampOn-${i}-0)" stroke="#1b1006" stroke-width="1"/>`;
    s += `<circle cx="${L.lx}" cy="${cy}" r="12.5" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.4"/><circle cx="${L.lx}" cy="${cy}" r="${R}" fill="url(#cpi-lampOff)" stroke="#1b1006" stroke-width="1"/>
      <g class="cpi-lamp" filter="url(#cpi-lampGlow-${i})" opacity="0">${glass}</g>
      <ellipse cx="${L.lx - 3}" cy="${f(y - 3.4)}" rx="3" ry="1.9" fill="#fff" opacity=".45"/>`;
    // The leader's frame (E-109): a gold ring round the dial, shown (and pulsing) on the highest value's dials.
    s += `<circle class="cpi-lead" cx="${L.nx}" cy="${f(y)}" r="21.5" fill="none" stroke="#ffd23f" stroke-width="2.6"/>`;
    s += `<circle cx="${L.nx}" cy="${f(y)}" r="19" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.5"/><circle cx="${L.nx}" cy="${f(y)}" r="15" fill="url(#cpi-enamel)"/>`;
    s += text("cpi-num", L.nx, y + 7, "0", 20);
    s += `</g>`;
  });
  return s;
}

/** The cast copper "PILE" sign on the thermometer's crown (Higgsfield's cast copper texture; our own letters). */
function castSign(cx, T) {
  const { w, h, y0 } = T.sign, x0 = cx - w / 2, yb = T.top + 6;
  const J = [0.8, -1.2, 1.5, -0.6, 1.1, -1.4, 0.4, 1.3, -0.9, 0.7, -1.1, 1.2];
  const pts = [];
  const r = 9, corners = [[x0 + r, y0 + r, 180], [x0 + w - r, y0 + r, 270], [x0 + w - r, y0 + h - r, 0], [x0 + r, y0 + h - r, 90]];
  let j = 0;
  for (const [a, b, a0] of corners) for (let k = 0; k <= 3; k++) { const t = ((a0 + k * 30) * Math.PI) / 180, rr = r + J[j++ % J.length] * 0.9; pts.push([a + rr * Math.cos(t), b + rr * Math.sin(t)]); }
  const path = "M" + pts.map((p) => p.map(f).join(" ")).join(" L") + "Z";
  const inner = `M${x0 + 7} ${y0 + 6} H${x0 + w - 7} Q${x0 + w - 5} ${y0 + 6} ${x0 + w - 5} ${y0 + 9} V${y0 + h - 8} Q${x0 + w - 5} ${y0 + h - 5} ${x0 + w - 8} ${y0 + h - 5} H${x0 + 8} Q${x0 + 5} ${y0 + h - 5} ${x0 + 5} ${y0 + h - 8} V${y0 + 9} Q${x0 + 5} ${y0 + 6} ${x0 + 8} ${y0 + 6}Z`;
  const ty = y0 + h / 2 + 10;
  const t = (dx, dy, fill, extra = "") => `<text class="cpi-pile" x="${f(cx + 2 + dx)}" y="${f(ty + dy)}" text-anchor="middle" fill="${fill}" ${extra}>PILE</text>`;
  let s = "";
  for (const dx of [-30, 30]) {
    s += `<rect x="${cx + dx - 7}" y="${y0 + h - 6}" width="14" height="${yb - (y0 + h) + 18}" rx="3" fill="url(#cpi-castCu)" stroke="#3a160a" stroke-width="1.4"/><rect x="${cx + dx - 7}" y="${y0 + h - 6}" width="14" height="${yb - (y0 + h) + 18}" rx="3" fill="#000" opacity=".25"/>`;
    s += `<polygon points="${[0, 60, 120, 180, 240, 300].map((a) => `${f(cx + dx + 5.5 * Math.cos((a * Math.PI) / 180))},${f(yb + 4 + 5.5 * Math.sin((a * Math.PI) / 180))}`).join(" ")}" fill="url(#cpi-brass)" stroke="#2a1806" stroke-width="1.2"/>`;
  }
  s += `<g filter="url(#cpi-shadow)"><path d="${path}" fill="url(#cpi-castCu)" stroke="#3a160a" stroke-width="2.2"/></g><path d="${path}" fill="url(#cpi-cuShade)"/>`;
  s += `<path d="${inner}" fill="none" stroke="#3f8f7c" stroke-width="5" opacity=".55" style="filter:blur(1.4px)"/>`;
  s += `<path d="${inner}" fill="none" stroke="#f0a777" stroke-width="2.2" opacity=".75" transform="translate(-.6 -.6)"/><path d="${inner}" fill="none" stroke="#3a160a" stroke-width="1.6" opacity=".8" transform="translate(.9 .9)"/><path d="${inner}" fill="none" stroke="url(#cpi-castCu)" stroke-width="2"/>`;
  for (const dx of [-w / 2 + 14, w / 2 - 14]) s += `<circle cx="${cx + dx}" cy="${y0 + h / 2}" r="4.2" fill="url(#cpi-brass)" stroke="#2a1806" stroke-width="1.2"/><path d="M${cx + dx - 2.6} ${y0 + h / 2} h5.2" stroke="#2a1806" stroke-width="1.2"/>`;
  const letters = t(0, 0, "#3f8f7c", 'filter="url(#cpi-patina)"') + t(1.6, 1.8, "#2a0f05") + t(-1, -1.1, "#ffc59a") + t(0, 0, "url(#cpi-castCu)") + t(0, 0, "url(#cpi-cuFace)");
  s += `<g class="cp-t cpi-pile-word" data-cx="${f(cx + 2)}" data-cy="${f(ty - 10)}">${letters}</g>`;
  return s;
}

/** The thermometer (static parts; board.js sets the mercury, the pointer, the number and the ticks' scale). */
export function thermoSVG(T, max) {
  const { cx, bx, gw } = T;
  const vy = (v) => T.tubeBot - ((T.tubeBot - T.tubeTop) * v) / max;
  let s = `<g filter="url(#cpi-shadow)"><rect x="${T.x0}" y="${T.top}" width="${T.x1 - T.x0}" height="${T.bot - T.top}" rx="${(T.x1 - T.x0) / 2}" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="2.5"/>
    <rect x="${T.x0 + 10}" y="${T.top + 22}" width="${T.x1 - T.x0 - 20}" height="${T.bot - T.top - 34}" rx="${(T.x1 - T.x0 - 20) / 2}" fill="url(#cpi-brassH)" opacity=".55" stroke="#3b2508" stroke-width="1.5"/></g>`;
  s += castSign(cx, T);
  for (let y = T.top + 70; y < T.bot - 30; y += 60) s += rivet(T.x0 + 7, y, 3) + rivet(T.x1 - 7, y, 3);
  const tx = bx + 12;
  const every = max > 40 ? 8 : 4;
  for (let v = 0; v <= max; v++) {
    const y = vy(v), k = v % every === 0 ? 14 : v % 2 === 0 ? 9 : 6;
    s += `<line x1="${f(tx)}" y1="${f(y)}" x2="${f(tx + k)}" y2="${f(y)}" stroke="#2a1806" stroke-width="${v % every ? 0.9 : 1.6}"/>`;
    if (v % every === 0) s += text("cpi-tick", tx + 32, y + 4, v, 13);
  }
  s += `<rect x="${bx - gw / 2}" y="${T.tubeTop - 8}" width="${gw}" height="${T.tubeBot - T.tubeTop + 30}" rx="${gw / 2}" fill="#0d0907" stroke="#7d6a52" stroke-width="1.5"/>`;
  s += `<g style="filter:drop-shadow(0 0 4px rgba(255,255,255,.7))"><rect class="cpi-merc" x="${bx - gw / 2 + 4}" y="${T.tubeBot}" width="${gw - 8}" height="26" rx="${(gw - 8) / 2}" fill="url(#cpi-mercury)"/></g>`;
  s += `<rect x="${bx - gw / 2}" y="${T.tubeTop - 8}" width="${gw}" height="${T.tubeBot - T.tubeTop + 30}" rx="${gw / 2}" fill="url(#cpi-glassV)" stroke="#d8c8a8" stroke-opacity=".5" stroke-width="1.2"/>`;
  s += `<circle cx="${bx}" cy="${MAIN_Y}" r="25" fill="url(#cpi-bulb)" stroke="#2a1806" stroke-width="2"/><path d="M${bx - 25} ${MAIN_Y} h50 M${bx} ${MAIN_Y - 25} v50" stroke="url(#cpi-brass)" stroke-width="4"/><circle cx="${bx}" cy="${MAIN_Y}" r="25" fill="none" stroke="url(#cpi-brass)" stroke-width="4"/>`;
  s += `<circle cx="${T.nx}" cy="${MAIN_Y}" r="20" fill="url(#cpi-brass)" stroke="#3b2508" stroke-width="1.5"/><circle cx="${T.nx}" cy="${MAIN_Y}" r="16" fill="url(#cpi-enamel)"/>`;
  s += text("cpi-num cpi-pile-n", T.nx, MAIN_Y + 7.5, "0", 21);
  s += `<path class="cpi-ptr" d="M${bx - gw / 2 - 3} 0 l-10 -6 v12 z" fill="#a3170f" stroke="#3b0a06" stroke-width="1"/>`;
  return s;
}

/** The lever plate: PILE on the left, PLAYERS on the right, the lever leaning to the one that is on (board.js turns it). */
export function leverSVG() {
  const { w, h } = LEVER, x0 = -w / 2;
  return `<g filter="url(#cpi-shadow)"><rect x="${x0}" y="0" width="${w}" height="${h}" rx="9" fill="url(#cpi-brassV)" stroke="#3b2508" stroke-width="2"/></g>
    ${rivet(x0 + 9, h / 2, 3)}${rivet(-x0 - 9, h / 2, 3)}
    <g class="cp-t" data-cx="0" data-cy="${h / 2}"><text class="cpi-eng cpi-w-pile" x="-26" y="${h / 2 + 4.5}" text-anchor="end">PILE</text><text class="cpi-eng cpi-w-players" x="26" y="${h / 2 + 4.5}">PLAYERS</text>
    <g class="cpi-lever" style="transform-origin:0px ${h / 2}px"><line x1="0" y1="${h / 2}" x2="0" y2="${h / 2 - 17}" stroke="#2a1a0b" stroke-width="7" stroke-linecap="round"/><line x1="0" y1="${h / 2}" x2="0" y2="${h / 2 - 17}" stroke="url(#cpi-brass)" stroke-width="4.5" stroke-linecap="round"/><circle cx="0" cy="${h / 2 - 17}" r="5.5" fill="#a3170f" stroke="#3b0a06" stroke-width="1.5"/></g>
    <circle cx="0" cy="${h / 2}" r="8" fill="#2a1a0b" stroke="#c9963f" stroke-width="2"/></g>`;
}
