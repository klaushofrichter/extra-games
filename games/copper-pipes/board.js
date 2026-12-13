// Copper Pipes board (E-088): the hex board in the middle with the Boiler at its centre and an inlet valve for every
// player on the rim, the fittings placed so far, every front's pipe glowing in its player's colour, and the fronts
// themselves at the cells they wait at. A new fitting drops in; then the fronts it moves travel along their pipes.
// The board's geometry stays as the table sees it (the inlets sit by their players); words turn to the board's front.
import { esc, playerColor, seatPlates, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, fittingSVG, hexPoints, matchingFor, portXY } from "/games/copper-pipes/assets/geometry.js";

const CX = 960, CY = 540, R = 56;
const ENDS = { vented: "vented", burst: "burst", sealed: "in the Boiler", running: "" };

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/board.css");
  root.innerHTML = `<div class="cp-root">
    <svg class="cp-svg" viewBox="0 0 1920 1080" aria-hidden="true">
      <g class="cp-grid" transform="translate(${CX} ${CY})"></g>
      <g class="cp-tiles" transform="translate(${CX} ${CY})"></g>
      <g class="cp-inlets" transform="translate(${CX} ${CY})"></g>
      <g class="cp-fronts" transform="translate(${CX} ${CY})"></g>
    </svg>
    <div class="cp-status"></div></div>`;
  const box = root.querySelector(".cp-root");
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, busy = 0, gone = false;

  // The grid and the Boiler, once.
  let grid = "";
  CELLS.forEach((_, c) => {
    if (c === BOILER) return;
    const [x, y] = cellXY(c, R);
    grid += `<polygon class="cp-cell" points="${hexPoints(R * 0.97, x, y)}"/>`;
  });
  grid += `<g class="cp-boiler"><circle r="${R * 0.92}" class="cp-boiler-body"/><circle r="${R * 0.62}" class="cp-gauge"/>
    <line class="cp-needle" x1="0" y1="0" x2="0" y2="${-R * 0.5}"/><circle r="${R * 0.08}" class="cp-hub"/></g>`;
  $(".cp-grid").innerHTML = grid;

  const color = (seat) => playerColor(info, seat);
  /** Where a front stands: the middle of the side of the cell it faces. */
  function frontXY(f) {
    const [x, y] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
    return [x + px, y + py];
  }

  function renderTiles() {
    const v = view;
    // Which pipe glows in whose colour: every front's trail.
    const glow = new Map();
    for (const seat of v.order) for (const [cell, a, b] of v.fronts[seat].trail) {
      const g = glow.get(cell) ?? {};
      g[`${a}-${b}`] = color(seat);
      glow.set(cell, g);
    }
    let s = "";
    v.board.forEach((p, c) => {
      if (!p) return;
      const [x, y] = cellXY(c, R);
      const fresh = v.last && v.last.cell === c ? " cp-new" : "";
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" class="cp-at${fresh}" data-cell="${c}">${fittingSVG(matchingFor(p.id, p.rot), R, { glow: glow.get(c) ?? {} })}</g>`;
    });
    $(".cp-tiles").innerHTML = s;
  }

  function renderInlets() {
    // A valve wheel in the player's colour outside the rim, at the port the front came in by.
    let s = "";
    for (const seat of view.order) {
      const f = view.fronts[seat];
      const first = f.trail[0];
      const cell = first ? first[0] : f.cell, side = first ? first[1] : f.side;
      const [x, y] = cellXY(cell, R), [px, py] = portXY(side, R);
      const ox = x + px * 1.45, oy = y + py * 1.45;
      s += `<g class="cp-valve" transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)})" style="--c:${color(seat)}"><circle r="17"/><path d="M-12 0H12M0 -12V12M-8.5 -8.5L8.5 8.5M-8.5 8.5L8.5 -8.5"/><circle r="5" class="cp-valve-hub"/></g>`;
    }
    $(".cp-inlets").innerHTML = s;
  }

  function renderFronts() {
    let s = "";
    for (const seat of view.order) {
      const f = view.fronts[seat];
      const [x, y] = frontXY(f);
      const turn = view.phase === "playing" && view.turn === seat;
      if (f.status === "running") s += `<g class="cp-front${turn ? " turn" : ""}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" style="--c:${color(seat)}"><circle r="20" class="cp-halo"/><circle r="11"/></g>`;
      else if (f.status === "vented" || f.status === "burst") s += `<g class="cp-out ${f.status}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" style="--c:${color(seat)}"><circle r="9"/></g>`;
    }
    // Sealed fronts: lamps round the Boiler in their colours.
    const sealed = view.order.filter((x) => view.fronts[x].status === "sealed");
    sealed.forEach((seat, i) => {
      const a = (i / Math.max(1, sealed.length)) * Math.PI * 2 - Math.PI / 2;
      s += `<circle class="cp-lamp" cx="${(Math.cos(a) * R * 0.78).toFixed(1)}" cy="${(Math.sin(a) * R * 0.78).toFixed(1)}" r="7" style="--c:${color(seat)}"/>`;
    });
    $(".cp-fronts").innerHTML = s;
    // The gauge needle: the share of the board laid.
    const laid = view.board.filter(Boolean).length;
    $(".cp-needle")?.setAttribute("transform", `rotate(${-120 + (240 * laid) / 60})`);
  }

  function renderStatus() {
    const v = view;
    const name = (x) => esc(v.names[x] ?? "?");
    let t;
    if (v.phase === "over") t = v.winners.length ? `${v.winners.map(name).join(" and ")} ${v.winners.length === 1 ? "wins" : "win"}` : "Game over";
    else t = `${name(v.turn)} places a fitting`;
    $(".cp-status").innerHTML = `<b>${t}</b><span>${v.pile} fittings in the pile · ${v.mode === "survival" ? "last front running wins" : "longest pipe wins, the Boiler doubles it"}</span>`;
    $(".cp-status").style.transform = `translate(-50%, 0) rotate(${info?.rotation ?? 0}deg)`;
  }

  function plateText(seat) {
    const v = view, f = v.fronts[seat];
    const pts = v.teams ? `${v.scores[seat]} · team ${v.sideScores[seat]}` : `${v.scores[seat]} ${v.scores[seat] === 1 ? "pt" : "pts"}`;
    const end = ENDS[f.status];
    return `${pts}${end ? ` · ${end}` : ""}`;
  }

  return {
    update(v, events, i) {
      view = v;
      info = i;
      seatPlates(box, i, (seat) => (v.fronts[seat] ? plateText(seat) : ""), { active: v.phase === "playing" ? v.turn : null });
      renderTiles();
      renderInlets();
      renderFronts();
      renderStatus();
      void events;
    },
    whenIdle: () =>
      new Promise((resolve) => {
        const t0 = Date.now();
        const check = () => (busy === 0 || gone || Date.now() - t0 > 6000 ? resolve() : setTimeout(check, 50));
        check();
      }),
    destroy() {
      gone = true;
    },
  };
}

