// Copper Pipes board (E-088, E-089): a dark riveted iron plate with baroque brass ornament (Higgsfield art), the hex
// board on it in a brass rim, the Boiler in the middle with its pressure gauge, and an inlet valve wheel in every
// player's colour on the rim. Fittings are SVG: copper pipes with highlights on brass plates, crossing pipes as
// bridges. A placed fitting turns into place with a clank; then every front it moves travels along its pipes as a
// glowing puff of steam in its player's colour, and vents with a whistle, bursts, or is sealed in the Boiler (the
// gauge swings). The board's geometry stays as the table sees it (each inlet sits by its player); words turn to the
// board's front. Reduced motion (the browser's setting) shortens every animation to a moment.
import { esc, playerColor, seatPlates, useStyles } from "/shared/board-kit.js";
import { BOILER, CELLS, cellXY, fittingSVG, hexPoints, inletXY, matchingFor, portXY, routePath, STATUS, VALVE } from "/games/copper-pipes/assets/geometry.js";
import { cue, loadSounds } from "/games/copper-pipes/assets/sounds.js";

const CX = 960, CY = 540, R = 52;
const ENDS = { vented: "vented", burst: "burst", sealed: "in the Boiler", running: "" };
const NS = "http://www.w3.org/2000/svg";

export function mount(root, ctx) {
  useStyles("/games/copper-pipes/board.css");
  const asset = (p) => ctx.assetUrl?.(p) ?? `/games/copper-pipes/assets/${p}`;
  loadSounds(asset);
  root.innerHTML = `<div class="cp-root" style="--plate:url('${asset("plate.webp")}')">
    <svg class="cp-svg" viewBox="0 0 1920 1080" aria-hidden="true">
      <defs>
        <pattern id="cp-brass" patternUnits="userSpaceOnUse" width="128" height="128"><image href="${asset("brass.webp")}" width="128" height="128"/></pattern>
        <linearGradient id="cp-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d28b"/><stop offset=".45" stop-color="#a8752f"/><stop offset=".7" stop-color="#e6b864"/><stop offset="1" stop-color="#6d4517"/></linearGradient>
        <radialGradient id="cp-puff"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
      </defs>
      <g transform="translate(${CX} ${CY})">
        <polygon class="cp-rim" points="${hexPoints(R * 8.2)}" transform="rotate(30)"/>
        <polygon class="cp-bed" points="${hexPoints(R * 7.95)}" transform="rotate(30)"/>
        <g class="cp-grid"></g>
        <g class="cp-tiles"></g>
        <g class="cp-trails"></g>
        <g class="cp-win"></g>
        <g class="cp-boiler"></g>
        <g class="cp-inlets"></g>
        <g class="cp-fronts"></g>
        <g class="cp-fx"></g>
      </g>
    </svg>
    <div class="cp-status"><b class="cp-what"></b><span class="cp-how"></span><span class="cp-notice" hidden></span></div></div>`;
  const box = root.querySelector(".cp-root");
  const $ = (s) => root.querySelector(s);
  let view = null, info = null, gone = false, endPlayed = false, playing = false;
  let anims = 0; // animations running (whenIdle waits for them)
  const hidden = new Set(); // seats whose front is travelling: drawn by the animation, not the fronts layer
  const queue = []; // moves waiting to be shown, one after another
  const reduced = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const color = (seat) => playerColor(info, seat);

  // The grid and the Boiler: drawn once.
  let grid = "";
  CELLS.forEach((_, c) => {
    if (c === BOILER) return;
    const [x, y] = cellXY(c, R);
    grid += `<polygon class="cp-cell" points="${hexPoints(R * 0.96, x, y)}"/>`;
  });
  $(".cp-grid").innerHTML = grid;
  $(".cp-boiler").innerHTML = `<circle class="cp-heat" r="${(R * 1.02).toFixed(1)}"/><image href="${asset("boiler.webp")}" x="${-R}" y="${-R}" width="${2 * R}" height="${2 * R}"/>
    <g class="cp-needle"><path d="M-2.4 4 L0 ${(-R * 0.36).toFixed(1)} L2.4 4 Z"/><circle r="3.6"/></g><g class="cp-lamps"></g>`;

  /** Where a front stands: the middle of the side of the cell it faces. */
  function frontXY(f) {
    const [x, y] = cellXY(f.cell, R), [px, py] = portXY(f.side, R);
    return [x + px, y + py];
  }

  // ---------- drawing the view ----------
  let tilesKey = "";
  function renderTiles(fresh = -1) {
    const key = view.board.map((p) => (p ? `${p.id}.${p.rot}` : "")).join(",");
    if (key === tilesKey && fresh < 0) return;
    tilesKey = key;
    let s = "";
    view.board.forEach((p, c) => {
      if (!p) return;
      const [x, y] = cellXY(c, R);
      // A new fitting turns into place from where it started on the phone (at most half a turn), dropping in.
      s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="${c === fresh ? "cp-drop" : ""}" style="--turn:${-60 * Math.min(p.rot, 3)}deg">${fittingSVG(matchingFor(p.id, p.rot), R, { fill: "url(#cp-brass)" })}</g></g>`;
    });
    $(".cp-tiles").innerHTML = s;
  }

  function renderTrails(skip = new Map()) {
    // Each front's pipe so far as one glowing path in its colour (a moving front's newest pipes come with its puff).
    let s = "";
    for (const seat of view.order) {
      const t = view.fronts[seat].trail;
      const n = t.length - (skip.get(seat) ?? 0);
      if (n > 0) s += `<path class="cp-trail" d="${routePath(t.slice(0, n), R)}" style="--c:${color(seat)}"/>`;
    }
    $(".cp-trails").innerHTML = s;
  }

  function renderInlets() {
    let s = "";
    for (const seat of view.order) {
      const f = view.fronts[seat];
      const first = f.trail[0];
      const cell = first ? first[0] : f.cell, side = first ? first[1] : f.side;
      const [vx, vy] = inletXY(cell, side, R);
      const turn = view.phase === "playing" && view.turn === seat;
      const r = VALVE.r, k = r * 0.74, d = r * 0.53;
      s += `<g transform="translate(${vx.toFixed(1)} ${vy.toFixed(1)})"><g class="cp-valve${turn ? " turn" : ""}" style="--c:${color(seat)}">
        <circle r="${r}" class="cp-valve-ring"/><path d="M${-k} 0H${k}M0 ${-k}V${k}M${-d} ${-d}L${d} ${d}M${-d} ${d}L${d} ${-d}"/><circle r="${(r * 0.32).toFixed(1)}" class="cp-valve-hub"/></g></g>`;
    }
    $(".cp-inlets").innerHTML = s;
  }

  function renderFronts() {
    let s = "";
    for (const seat of view.order) {
      if (hidden.has(seat)) continue;
      const f = view.fronts[seat];
      const [x, y] = frontXY(f);
      const turn = view.phase === "playing" && view.turn === seat;
      if (f.status === "running") s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="cp-front${turn ? " turn" : ""}" style="--c:${color(seat)};color:${color(seat)}"><circle r="24" class="cp-halo" fill="url(#cp-puff)"/><circle r="10" class="cp-core"/></g></g>`;
      else if (f.status === "vented" || f.status === "burst") s += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" class="cp-out ${f.status}" style="--c:${color(seat)}"><circle r="9"/><path d="M-5 -5L5 5M-5 5L5 -5"/></g>`;
    }
    $(".cp-fronts").innerHTML = s;
    // Sealed fronts: lamps round the gauge in their colours.
    const sealed = view.order.filter((x) => view.fronts[x].status === "sealed" && !hidden.has(x));
    $(".cp-lamps").innerHTML = sealed
      .map((seat, i) => {
        const a = (i / Math.max(1, sealed.length)) * Math.PI * 2 + Math.PI / 2;
        return `<circle class="cp-lamp" cx="${(Math.cos(a) * R * 0.52).toFixed(1)}" cy="${(Math.sin(a) * R * 0.52).toFixed(1)}" r="6" style="--c:${color(seat)}"/>`;
      })
      .join("");
    // The gauge: the pressure is the share of the board laid, and more for every front in the Boiler.
    const laid = view.board.filter(Boolean).length;
    const p = Math.min(1, laid / 60 + sealed.length * 0.05);
    $(".cp-needle").style.transform = `rotate(${(-135 + 270 * p).toFixed(1)}deg)`;
  }

  function renderStatus() {
    const v = view;
    const name = (x) => esc(v.names[x] ?? "?");
    const t = v.phase === "over" ? (v.winners.length ? `${v.winners.map(name).join(" and ")} ${v.winners.length === 1 ? "wins" : "win"}` : "Game over") : `${name(v.turn)} places a fitting`;
    $(".cp-what").innerHTML = t;
    $(".cp-how").textContent = `${v.pile} ${v.pile === 1 ? "fitting" : "fittings"} in the pile · ${v.mode === "survival" ? "last front running wins" : "longest pipe wins · the Boiler doubles it"}${v.teams ? " · teams" : ""}`;
    // Teams ticked with 2, 3, 5 or 7 players: said for the whole game (E-092).
    $(".cp-notice").hidden = !v.notice;
    $(".cp-notice").textContent = v.notice ? `${v.notice}.` : "";
    // Beside the board, as its reader sees it: placed and turned for the board's facing (E-091).
    const r = info?.rotation ?? 0;
    const [x, y] = STATUS.at[r] ?? STATUS.at[0];
    const el = $(".cp-status");
    el.dataset.facing = String(r);
    el.style.cssText = `left:${x}px;top:${y}px;width:${STATUS.w}px;max-height:${STATUS.h}px;transform:translate(-50%, -50%) rotate(${r}deg)`;
  }

  // Each plate carries one badge (games-service's badge convention, D-235): Winner at the end; while the game runs,
  // the front's state: steam puffing while it runs, a quiet Vented, Burst or Boiler once it is out (E-090).
  const ICON = {
    run: `<svg viewBox="0 0 24 24" aria-hidden="true"><g class="cp-steam-icon"><circle cx="7" cy="16" r="4"/><circle cx="13" cy="11" r="5"/><circle cx="18" cy="16" r="3.5"/></g></svg>`,
    vented: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h10a3 3 0 1 0-3-3M3 14h14a3 3 0 1 1-3 3M3 19h6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    burst: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.4 6.2L21 7l-4.3 5 4.3 5-6.6-1.2L12 22l-2.4-6.2L3 17l4.3-5L3 7l6.6 1.2z" fill="currentColor"/></svg>`,
    sealed: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 13l4-4M10 3h4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    won: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v3a6 6 0 0 1-12 0zM10 13h4v3h3v3H7v-3h3z" fill="#1b1407"/></svg>`,
  };
  const WORD = { vented: "Vented", burst: "Burst", sealed: "Boiler" };
  function badge(seat) {
    const v = view, f = v.fronts[seat];
    // With teams, both partners' badges carry their team's mark, A to D, before the front's state (E-092).
    const t = v.teams && v.teamMark?.[seat] ? `<b class="cp-team" data-team="${v.teamMark[seat]}">${v.teamMark[seat]}</b>` : "";
    if (v.phase === "over" && v.winners.includes(seat)) return `<span class="cp-badge won">${t}${ICON.won}Winner</span>`;
    // Puffs of steam rise from a running front's badge (HTML elements, so that every browser animates them, E-091).
    if (f.status === "running") return `<span class="cp-badge run" style="--c:${color(seat)}">${t}${ICON.run}<i class="cp-puffs" aria-hidden="true"><b></b><b></b><b></b></i>${v.phase === "over" ? "Running" : "Steam"}</span>`;
    return `<span class="cp-badge out ${f.status}">${t}${ICON[f.status]}${WORD[f.status]}</span>`;
  }
  function plateText(seat) {
    const v = view, f = v.fronts[seat];
    const pts = v.teams ? `${v.scores[seat]} · team ${v.sideScores[seat]}` : `${v.scores[seat]} ${v.scores[seat] === 1 ? "pt" : "pts"}`;
    const hand = f.status === "running" && v.phase === "playing" ? ` · ${v.handCounts[seat]} in hand` : ` · pipe ${f.len}`;
    return `${pts}${hand}${badge(seat)}`;
  }

  // The end: every winning pipe pulses, and puffs of steam in its colour travel along it, until the board moves on to
  // Awards and Results (the platform keeps this screen until someone taps it). Reduced motion: a steady glow (E-090).
  let winKey = "";
  function renderWin() {
    const key = view.phase === "over" && !playing && !queue.length ? `${view.moveNo}:${view.winners.join(",")}:${reduced()}` : "";
    if (key === winKey) return;
    winKey = key;
    if (!key) return void ($(".cp-win").innerHTML = "");
    let s = "";
    for (const seat of view.winners) {
      const t = view.fronts[seat].trail;
      if (!t.length) continue;
      const id = `cp-win-${seat}`;
      s += `<path id="${id}" class="cp-win-line" d="${routePath(t, R)}" style="--c:${color(seat)}"/>`;
      if (reduced()) continue;
      const dur = Math.max(2.5, t.length * 0.35).toFixed(2);
      for (let k = 0; k < 5; k++)
        s += `<circle class="cp-bubble" r="${7 - k * 0.6}" style="--c:${color(seat)};color:${color(seat)}" fill="url(#cp-puff)"><animateMotion dur="${dur}s" begin="${((k * Number(dur)) / 5).toFixed(2)}s" repeatCount="indefinite" rotate="auto"><mpath href="#${id}"/></animateMotion></circle>`;
    }
    $(".cp-win").innerHTML = s;
  }

  function draw() {
    seatPlates(box, info, (seat) => (view.fronts[seat] ? plateText(seat) : ""), { active: view.phase === "playing" ? view.turn : null });
    renderTiles();
    renderInlets();
    renderFronts();
    renderStatus();
    renderWin();
  }

  // ---------- animating a move ----------
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function el(tag, attrs, parent = $(".cp-fx")) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    parent.appendChild(e);
    return e;
  }

  /** A puff of steam (vent) or a burst, at a point. */
  function puff([x, y], kind, seat) {
    const g = el("g", { class: `cp-puff ${kind}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, style: `--c:${color(seat)}` });
    const n = kind === "burst" ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = el("circle", { r: kind === "burst" ? 9 : 12 }, g);
      c.style.setProperty("--dx", `${(Math.cos(a) * (kind === "burst" ? 50 : 36)).toFixed(0)}px`);
      c.style.setProperty("--dy", `${(Math.sin(a) * (kind === "burst" ? 50 : 36)).toFixed(0)}px`);
    }
    if (kind === "burst") el("path", { d: "M0 -28L7 -8L27 -10L11 3L18 23L0 11L-18 23L-11 3L-27 -10L-7 -8Z", class: "cp-star" }, g);
    setTimeout(() => g.remove(), 1500);
  }

  /** One front along its new pipes: its trail grows behind a glowing puff of steam. */
  function travel(seat, mv, stepMs) {
    if (!mv.path.length) return Promise.resolve();
    const t = view.fronts[seat].trail;
    const path = el("path", { class: "cp-trail", d: routePath(t.slice(t.length - mv.path.length), R), style: `--c:${color(seat)}` }, $(".cp-trails"));
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len} ${len}`;
    path.style.strokeDashoffset = `${len}`;
    const dot = el("g", { class: "cp-front moving", style: `--c:${color(seat)};color:${color(seat)}` });
    el("circle", { r: 24, class: "cp-halo", fill: "url(#cp-puff)" }, dot);
    el("circle", { r: 10, class: "cp-core" }, dot);
    const dur = Math.max(1, mv.path.length * stepMs);
    const t0 = performance.now();
    return new Promise((resolve) => {
      const frame = (now) => {
        const k = gone ? 1 : Math.min(1, (now - t0) / dur);
        const at = path.getPointAtLength(len * k);
        dot.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`);
        path.style.strokeDashoffset = `${(len * (1 - k)).toFixed(1)}`;
        if (k < 1) requestAnimationFrame(frame);
        else {
          dot.remove();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async function show({ placed, flowed }) {
    const fast = reduced();
    const moves = flowed?.moves ?? [];
    for (const m of moves) hidden.add(m.seat);
    renderTrails(new Map(moves.map((m) => [m.seat, m.path.length])));
    renderFronts();
    // The fitting turns into place, ratchet clicks, and lands with a clank.
    const turns = Math.min(placed.rot, 3);
    for (let i = 0; i < turns; i++) cue(info, "rotate", { volume: 0.7, delay: i * 0.08 });
    renderTiles(placed.cell);
    await wait(fast ? 0 : 120 + turns * 80);
    cue(info, "place");
    await wait(fast ? 0 : 300);
    // Every front moves at once, a pipe at a time, as the rules move them.
    const steps = Math.max(0, ...moves.map((m) => m.path.length));
    const stepMs = fast ? 0 : Math.max(120, Math.min(280, 2600 / Math.max(1, steps)));
    if (steps) cue(info, "flow", { volume: Math.min(1, 0.5 + steps * 0.08) });
    await Promise.all(
      moves.map(async (m) => {
        await travel(m.seat, m, stepMs);
        hidden.delete(m.seat);
        const at = frontXY(view.fronts[m.seat]);
        if (m.end === "vented") (puff(at, "vent", m.seat), cue(info, "vent"));
        else if (m.end === "burst") (puff(at, "burst", m.seat), cue(info, "burst"));
        else if (m.end === "sealed") {
          const b = $(".cp-boiler");
          b.classList.remove("sealing");
          void b.getBoundingClientRect();
          b.classList.add("sealing");
          cue(info, "seal");
        }
        renderFronts();
      }),
    );
    renderTrails();
    if (!fast && moves.some((m) => m.end !== "running")) await wait(600);
  }

  async function pump() {
    if (playing) return;
    playing = true;
    anims++;
    try {
      while (queue.length && !gone) await show(queue.shift());
    } catch {
      // A drawing problem never holds the game: the view is drawn whole below.
    } finally {
      anims--;
      playing = false;
      hidden.clear();
      if (view && !gone) {
        renderTrails();
        renderFronts();
        renderWin();
        ending();
      }
    }
  }
  function ending() {
    if (view.phase === "over" && !endPlayed) {
      endPlayed = true;
      cue(info, "end");
    }
  }

  return {
    update(v, events, i) {
      const first = !view;
      view = v;
      info = i;
      const placed = events.find((e) => e.name === "placed")?.data;
      const flowed = events.find((e) => e.name === "flowed")?.data;
      const move = placed && !first;
      if (move) queue.push({ placed, flowed });
      draw();
      if (move) pump();
      else if (!playing) {
        renderTrails();
        if (events.some((e) => e.name === "over")) ending();
        else if (v.phase === "over") endPlayed = true;
      }
    },
    // The platform waits for this before an AI player moves and before Awards and Results: moves play one by one.
    whenIdle: () =>
      new Promise((resolve) => {
        const t0 = Date.now();
        const check = () => (gone || (anims === 0 && !queue.length) || Date.now() - t0 > 10000 ? resolve() : setTimeout(check, 40));
        check();
      }),
    destroy() {
      gone = true;
      queue.length = 0;
    },
  };
}
